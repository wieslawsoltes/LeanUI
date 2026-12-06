/**
 * Zero-dependency Kiwi Binary Schema & Message Codec (Figma native `.fig` / `fig-kiwi` wire format).
 *
 * Implements the exact Kiwi wire specification used by Figma:
 * - Primitive types: bool (-1), byte (-2), int (-3), uint (-4), float (-5), string (-6), int64 (-7), uint64 (-8)
 * - Definitions: ENUM (kind=0), STRUCT (kind=1), MESSAGE (kind=2)
 * - Dynamic schema decoding (reads any real `.fig` file's embedded Kiwi schema chunk)
 * - Schema & message encoding (writes spec-compliant `fig-kiwi` binary streams)
 */

export type KiwiDefinitionKind = 'ENUM' | 'STRUCT' | 'MESSAGE';

export interface KiwiField {
  name: string;
  /** Built-in type name ('bool'|'byte'|'int'|'uint'|'float'|'string'|'int64'|'uint64') or custom definition name */
  type: string;
  /** Numeric type index in schema (-1..-8 for built-ins, >=0 for definitions) */
  typeId?: number;
  isArray: boolean;
  /** Enum value or Message field tag (1-based for MESSAGE, 0-based for ENUM/STRUCT) */
  value: number;
}

export interface KiwiDefinition {
  name: string;
  kind: KiwiDefinitionKind;
  fields: KiwiField[];
}

export interface KiwiSchema {
  definitions: KiwiDefinition[];
}

export const KIWI_BUILTIN_TYPES = ['bool', 'byte', 'int', 'uint', 'float', 'string', 'int64', 'uint64'] as const;

const UTF8_ENC = new TextEncoder();
const UTF8_DEC = new TextDecoder('utf-8');

const f32View = new Float32Array(1);
const u32View = new Uint32Array(f32View.buffer);

export class KiwiByteBuffer {
  private buf: Uint8Array;
  private pos = 0;
  private len = 0;

  constructor(data?: Uint8Array) {
    if (data) {
      this.buf = data;
      this.len = data.length;
    } else {
      this.buf = new Uint8Array(1024);
      this.len = 0;
    }
  }

  get offset(): number {
    return this.pos;
  }

  get length(): number {
    return this.len;
  }

  toUint8Array(): Uint8Array {
    return this.buf.subarray(0, this.len);
  }

  private grow(extra: number): void {
    if (this.pos + extra <= this.buf.length) return;
    let next = Math.max(this.buf.length * 2, this.pos + extra);
    const copy = new Uint8Array(next);
    copy.set(this.buf.subarray(0, this.len));
    this.buf = copy;
  }

  private advanceWrite(n: number): void {
    this.pos += n;
    if (this.pos > this.len) this.len = this.pos;
  }

  readByte(): number {
    if (this.pos >= this.len) throw new Error('KiwiByteBuffer: unexpected EOF reading byte');
    return this.buf[this.pos++];
  }

  writeByte(v: number): void {
    this.grow(1);
    this.buf[this.pos] = v & 0xff;
    this.advanceWrite(1);
  }

  readByteArray(): Uint8Array {
    const count = this.readVarUint();
    if (this.pos + count > this.len) throw new Error('KiwiByteBuffer: unexpected EOF reading byte array');
    const slice = new Uint8Array(this.buf.subarray(this.pos, this.pos + count));
    this.pos += count;
    return slice;
  }

  writeByteArray(arr: Uint8Array): void {
    this.writeVarUint(arr.length);
    this.grow(arr.length);
    this.buf.set(arr, this.pos);
    this.advanceWrite(arr.length);
  }

  readVarUint(): number {
    let value = 0;
    let shift = 0;
    for (;;) {
      const byte = this.readByte();
      value |= (byte & 0x7f) << shift;
      shift += 7;
      if ((byte & 0x80) === 0 || shift >= 35) break;
    }
    return value >>> 0;
  }

  writeVarUint(value: number): void {
    let v = value >>> 0;
    do {
      const byte = v & 0x7f;
      v >>>= 7;
      this.writeByte(v !== 0 ? byte | 0x80 : byte);
    } while (v !== 0);
  }

  readVarInt(): number {
    const v = this.readVarUint();
    return (v & 1) !== 0 ? ~(v >>> 1) : v >>> 1;
  }

  writeVarInt(value: number): void {
    const i = value | 0;
    this.writeVarUint(((i << 1) ^ (i >> 31)) >>> 0);
  }

  readVarUint64(): bigint {
    let value = 0n;
    let shift = 0n;
    for (let i = 0; i < 9; i++) {
      const byte = this.readByte();
      if (i === 8) {
        value |= BigInt(byte) << 56n;
        break;
      }
      value |= BigInt(byte & 0x7f) << shift;
      shift += 7n;
      if ((byte & 0x80) === 0) break;
    }
    return value;
  }

  writeVarUint64(value: bigint | number): void {
    let v = BigInt.asUintN(64, typeof value === 'bigint' ? value : BigInt(Math.trunc(value || 0)));
    for (let i = 0; i < 8 && v > 0x7fn; i++) {
      this.writeByte(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    this.writeByte(Number(v & 0xffn));
  }

  readVarInt64(): bigint {
    const v = this.readVarUint64();
    return (v & 1n) !== 0n ? ~(v >> 1n) : v >> 1n;
  }

  writeVarInt64(value: bigint | number): void {
    const i = BigInt.asIntN(64, typeof value === 'bigint' ? value : BigInt(Math.trunc(value || 0)));
    const zz = (i << 1n) ^ (i >> 63n);
    this.writeVarUint64(BigInt.asUintN(64, zz));
  }

  /** Kiwi rotated-exponent float encoding (0 -> single 0 byte; else 4 bytes with exponent rotated to LSB). */
  readVarFloat(): number {
    const first = this.readByte();
    if (first === 0) return 0;
    const b1 = this.readByte();
    const b2 = this.readByte();
    const b3 = this.readByte();
    let bits = first | (b1 << 8) | (b2 << 16) | (b3 << 24);
    bits = ((bits << 23) | (bits >>> 9)) >>> 0;
    u32View[0] = bits;
    return f32View[0];
  }

  writeVarFloat(value: number): void {
    f32View[0] = Number.isFinite(value) ? value : 0;
    let bits = u32View[0];
    bits = ((bits >>> 23) | (bits << 9)) >>> 0;
    if ((bits & 0xff) === 0) {
      this.writeByte(0);
      return;
    }
    this.writeByte(bits & 0xff);
    this.writeByte((bits >>> 8) & 0xff);
    this.writeByte((bits >>> 16) & 0xff);
    this.writeByte((bits >>> 24) & 0xff);
  }

  readString(): string {
    const start = this.pos;
    while (this.pos < this.len && this.buf[this.pos] !== 0) {
      this.pos++;
    }
    const str = UTF8_DEC.decode(this.buf.subarray(start, this.pos));
    if (this.pos < this.len) this.pos++; // consume NUL terminator
    return str;
  }

  writeString(value: string): void {
    const encoded = UTF8_ENC.encode(value || '');
    this.grow(encoded.length + 1);
    this.buf.set(encoded, this.pos);
    this.buf[this.pos + encoded.length] = 0;
    this.advanceWrite(encoded.length + 1);
  }
}

/* =========================================================================
 * 1. KIWI BINARY SCHEMA DECODER & ENCODER
 * ========================================================================= */

const KIND_FROM_BYTE: KiwiDefinitionKind[] = ['ENUM', 'STRUCT', 'MESSAGE'];
const KIND_TO_BYTE: Record<KiwiDefinitionKind, number> = { ENUM: 0, STRUCT: 1, MESSAGE: 2 };

export function decodeKiwiSchema(bytes: Uint8Array): KiwiSchema {
  const bb = new KiwiByteBuffer(bytes);
  const defCount = bb.readVarUint();
  const rawDefs: Array<{
    name: string;
    kind: KiwiDefinitionKind;
    rawFields: Array<{ name: string; typeId: number; isArray: boolean; value: number }>;
  }> = [];

  for (let i = 0; i < defCount; i++) {
    const name = bb.readString();
    const kindByte = bb.readByte();
    const kind = KIND_FROM_BYTE[kindByte] ?? 'MESSAGE';
    const fieldCount = bb.readVarUint();
    const rawFields: Array<{ name: string; typeId: number; isArray: boolean; value: number }> = [];
    for (let f = 0; f < fieldCount; f++) {
      const fName = bb.readString();
      const typeId = bb.readVarInt();
      const isArray = (bb.readByte() & 1) !== 0;
      const value = bb.readVarUint();
      rawFields.push({ name: fName, typeId, isArray, value });
    }
    rawDefs.push({ name, kind, rawFields });
  }

  const definitions: KiwiDefinition[] = rawDefs.map((d) => ({
    name: d.name,
    kind: d.kind,
    fields: d.rawFields.map((f) => {
      let typeName = 'uint';
      if (d.kind === 'ENUM') {
        typeName = 'uint';
      } else if (f.typeId < 0) {
        typeName = KIWI_BUILTIN_TYPES[~f.typeId] ?? 'uint';
      } else if (f.typeId < rawDefs.length) {
        typeName = rawDefs[f.typeId].name;
      }
      return {
        name: f.name,
        type: typeName,
        typeId: f.typeId,
        isArray: f.isArray,
        value: f.value
      };
    })
  }));

  return { definitions };
}

export function encodeKiwiSchema(schema: KiwiSchema): Uint8Array {
  const bb = new KiwiByteBuffer();
  const nameToIndex = new Map<string, number>();
  schema.definitions.forEach((d, idx) => nameToIndex.set(d.name, idx));

  bb.writeVarUint(schema.definitions.length);
  for (const def of schema.definitions) {
    bb.writeString(def.name);
    bb.writeByte(KIND_TO_BYTE[def.kind]);
    bb.writeVarUint(def.fields.length);
    for (const f of def.fields) {
      bb.writeString(f.name);
      let typeId = 0;
      if (def.kind !== 'ENUM') {
        const builtinIdx = (KIWI_BUILTIN_TYPES as readonly string[]).indexOf(f.type);
        if (builtinIdx >= 0) {
          typeId = ~builtinIdx;
        } else {
          const customIdx = nameToIndex.get(f.type);
          if (customIdx === undefined) {
            throw new Error(`KiwiSchema: unknown type "${f.type}" on ${def.name}.${f.name}`);
          }
          typeId = customIdx;
        }
      }
      bb.writeVarInt(typeId);
      bb.writeByte(f.isArray ? 1 : 0);
      bb.writeVarUint(f.value);
    }
  }
  return bb.toUint8Array();
}

/* =========================================================================
 * 2. DYNAMIC SCHEMA-DRIVEN MESSAGE DECODER & ENCODER
 * ========================================================================= */

interface CompiledSchema {
  byName: Map<string, KiwiDefinition>;
  enumToName: Map<string, Map<number, string>>;
  enumToVal: Map<string, Map<string, number>>;
  msgFieldByTag: Map<string, Map<number, KiwiField>>;
}

function compileSchema(schema: KiwiSchema): CompiledSchema {
  const byName = new Map<string, KiwiDefinition>();
  const enumToName = new Map<string, Map<number, string>>();
  const enumToVal = new Map<string, Map<string, number>>();
  const msgFieldByTag = new Map<string, Map<number, KiwiField>>();

  for (const def of schema.definitions) {
    byName.set(def.name, def);
    if (def.kind === 'ENUM') {
      const toName = new Map<number, string>();
      const toVal = new Map<string, number>();
      for (const f of def.fields) {
        toName.set(f.value, f.name);
        toVal.set(f.name, f.value);
      }
      enumToName.set(def.name, toName);
      enumToVal.set(def.name, toVal);
    } else if (def.kind === 'MESSAGE') {
      const byTag = new Map<number, KiwiField>();
      for (const f of def.fields) byTag.set(f.value, f);
      msgFieldByTag.set(def.name, byTag);
    }
  }
  return { byName, enumToName, enumToVal, msgFieldByTag };
}

function decodeTypeValue(bb: KiwiByteBuffer, typeName: string, cs: CompiledSchema): unknown {
  switch (typeName) {
    case 'bool':
      return bb.readByte() !== 0;
    case 'byte':
      return bb.readByte();
    case 'int':
      return bb.readVarInt();
    case 'uint':
      return bb.readVarUint();
    case 'float':
      return bb.readVarFloat();
    case 'string':
      return bb.readString();
    case 'int64':
      return bb.readVarInt64();
    case 'uint64':
      return bb.readVarUint64();
    default: {
      const def = cs.byName.get(typeName);
      if (!def) throw new Error(`Kiwi decode: unknown type "${typeName}"`);
      if (def.kind === 'ENUM') {
        const num = bb.readVarUint();
        return cs.enumToName.get(typeName)?.get(num) ?? num;
      }
      if (def.kind === 'STRUCT') {
        const obj: Record<string, unknown> = {};
        for (const f of def.fields) {
          obj[f.name] = decodeFieldValue(bb, f, cs);
        }
        return obj;
      }
      // MESSAGE: tag-value pairs terminated by tag 0
      const obj: Record<string, unknown> = {};
      const tagMap = cs.msgFieldByTag.get(typeName)!;
      for (;;) {
        const tag = bb.readVarUint();
        if (tag === 0) break;
        const field = tagMap.get(tag);
        if (!field) {
          throw new Error(`Kiwi decode: unknown field tag ${tag} in MESSAGE "${typeName}"`);
        }
        obj[field.name] = decodeFieldValue(bb, field, cs);
      }
      return obj;
    }
  }
}

function decodeFieldValue(bb: KiwiByteBuffer, field: KiwiField, cs: CompiledSchema): unknown {
  if (!field.isArray) {
    return decodeTypeValue(bb, field.type, cs);
  }
  if (field.type === 'byte') {
    return bb.readByteArray();
  }
  const len = bb.readVarUint();
  const arr: unknown[] = new Array(len);
  for (let i = 0; i < len; i++) {
    arr[i] = decodeTypeValue(bb, field.type, cs);
  }
  return arr;
}

function encodeTypeValue(bb: KiwiByteBuffer, typeName: string, value: unknown, cs: CompiledSchema): void {
  switch (typeName) {
    case 'bool':
      bb.writeByte(value ? 1 : 0);
      return;
    case 'byte':
      bb.writeByte(Number(value ?? 0));
      return;
    case 'int':
      bb.writeVarInt(Number(value ?? 0));
      return;
    case 'uint':
      bb.writeVarUint(Number(value ?? 0));
      return;
    case 'float':
      bb.writeVarFloat(Number(value ?? 0));
      return;
    case 'string':
      bb.writeString(String(value ?? ''));
      return;
    case 'int64':
      bb.writeVarInt64(typeof value === 'bigint' ? value : Number(value ?? 0));
      return;
    case 'uint64':
      bb.writeVarUint64(typeof value === 'bigint' ? value : Number(value ?? 0));
      return;
    default: {
      const def = cs.byName.get(typeName);
      if (!def) throw new Error(`Kiwi encode: unknown type "${typeName}"`);
      if (def.kind === 'ENUM') {
        const num =
          typeof value === 'number'
            ? value
            : cs.enumToVal.get(typeName)?.get(String(value)) ?? 0;
        bb.writeVarUint(num);
        return;
      }
      const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
      if (def.kind === 'STRUCT') {
        for (const f of def.fields) {
          encodeFieldValue(bb, f, record[f.name], cs);
        }
        return;
      }
      // MESSAGE: write present fields with 1-based tags, terminated by 0
      for (const f of def.fields) {
        const fv = record[f.name];
        if (fv !== undefined && fv !== null) {
          bb.writeVarUint(f.value);
          encodeFieldValue(bb, f, fv, cs);
        }
      }
      bb.writeVarUint(0);
    }
  }
}

function encodeFieldValue(bb: KiwiByteBuffer, field: KiwiField, value: unknown, cs: CompiledSchema): void {
  if (!field.isArray) {
    encodeTypeValue(bb, field.type, value, cs);
    return;
  }
  if (field.type === 'byte') {
    const bytes = value instanceof Uint8Array ? value : new Uint8Array(Array.isArray(value) ? value : []);
    bb.writeByteArray(bytes);
    return;
  }
  const arr = Array.isArray(value) ? value : [];
  bb.writeVarUint(arr.length);
  for (let i = 0; i < arr.length; i++) {
    encodeTypeValue(bb, field.type, arr[i], cs);
  }
}

export function decodeKiwiMessage(
  schema: KiwiSchema,
  bytes: Uint8Array,
  rootTypeName = 'Message'
): Record<string, unknown> {
  const cs = compileSchema(schema);
  const rootName = cs.byName.has(rootTypeName)
    ? rootTypeName
    : schema.definitions.find((d) => d.name === 'Message')?.name ||
      schema.definitions[schema.definitions.length - 1]?.name ||
      rootTypeName;
  const bb = new KiwiByteBuffer(bytes);
  return decodeTypeValue(bb, rootName, cs) as Record<string, unknown>;
}

export function encodeKiwiMessage(
  schema: KiwiSchema,
  message: Record<string, unknown>,
  rootTypeName = 'Message'
): Uint8Array {
  const cs = compileSchema(schema);
  const bb = new KiwiByteBuffer();
  encodeTypeValue(bb, rootTypeName, message, cs);
  return bb.toUint8Array();
}

/* =========================================================================
 * 3. CANONICAL FIGMA KIWI SCHEMA (Used for Native `.fig` Writing)
 * ========================================================================= */

function enumDef(name: string, entries: Array<[string, number]>): KiwiDefinition {
  return {
    name,
    kind: 'ENUM',
    fields: entries.map(([n, value]) => ({ name: n, type: 'uint', isArray: false, value }))
  };
}

function structDef(name: string, fields: Array<[string, string, boolean?]>): KiwiDefinition {
  return {
    name,
    kind: 'STRUCT',
    fields: fields.map(([n, type, isArray], idx) => ({ name: n, type, isArray: Boolean(isArray), value: idx + 1 }))
  };
}

function msgDef(name: string, fields: Array<[string, string, number, boolean?]>): KiwiDefinition {
  return {
    name,
    kind: 'MESSAGE',
    fields: fields.map(([n, type, value, isArray]) => ({ name: n, type, isArray: Boolean(isArray), value }))
  };
}

/**
 * Spec-faithful Figma Kiwi schema covering Document/Canvas/Frame/Component/Instance/Text/Vector/Shapes,
 * Auto-Layout Stack properties, Fills/Gradients/Strokes/Effects, Typography, and Figma Variables.
 */
export const FIGMA_KIWI_SCHEMA: KiwiSchema = {
  definitions: [
    enumDef('MessageType', [
      ['JOIN_START', 0],
      ['NODE_CHANGES', 1],
      ['USER_CHANGES', 2]
    ]),
    enumDef('NodeType', [
      ['NONE', 0],
      ['DOCUMENT', 1],
      ['CANVAS', 2],
      ['GROUP', 3],
      ['FRAME', 4],
      ['BOOLEAN_OPERATION', 5],
      ['VECTOR', 6],
      ['STAR', 7],
      ['LINE', 8],
      ['ELLIPSE', 9],
      ['RECTANGLE', 10],
      ['REGULAR_POLYGON', 11],
      ['ROUNDED_RECTANGLE', 12],
      ['TEXT', 13],
      ['SLICE', 14],
      ['SYMBOL', 15],
      ['INSTANCE', 16],
      ['STICKY', 17],
      ['SECTION', 21],
      ['VARIABLE', 25],
      ['VARIABLE_SET', 26]
    ]),
    enumDef('PaintType', [
      ['SOLID', 0],
      ['GRADIENT_LINEAR', 1],
      ['GRADIENT_RADIAL', 2],
      ['GRADIENT_ANGULAR', 3],
      ['GRADIENT_DIAMOND', 4],
      ['IMAGE', 5]
    ]),
    enumDef('EffectType', [
      ['INNER_SHADOW', 0],
      ['DROP_SHADOW', 1],
      ['FOREGROUND_BLUR', 2],
      ['BACKGROUND_BLUR', 3]
    ]),
    enumDef('StrokeAlign', [
      ['CENTER', 0],
      ['INSIDE', 1],
      ['OUTSIDE', 2]
    ]),
    enumDef('StackMode', [
      ['NONE', 0],
      ['HORIZONTAL', 1],
      ['VERTICAL', 2]
    ]),
    enumDef('StackAlign', [
      ['MIN', 0],
      ['CENTER', 1],
      ['MAX', 2],
      ['BASELINE', 3],
      ['SPACE_BETWEEN', 4],
      ['STRETCH', 5]
    ]),
    enumDef('StackSizing', [
      ['FIXED', 0],
      ['RESIZE_TO_FIT', 1]
    ]),
    enumDef('TextAlignHorizontal', [
      ['LEFT', 0],
      ['CENTER', 1],
      ['RIGHT', 2],
      ['JUSTIFIED', 3]
    ]),
    enumDef('NumberUnits', [
      ['RAW', 0],
      ['PIXELS', 1],
      ['PERCENT', 2]
    ]),
    enumDef('WindingRule', [
      ['NONZERO', 0],
      ['ODD', 1]
    ]),
    enumDef('VariableResolvedDataType', [
      ['BOOLEAN', 0],
      ['FLOAT', 1],
      ['STRING', 2],
      ['COLOR', 4]
    ]),
    structDef('GUID', [
      ['sessionID', 'uint'],
      ['localID', 'uint']
    ]),
    structDef('Color', [
      ['r', 'float'],
      ['g', 'float'],
      ['b', 'float'],
      ['a', 'float']
    ]),
    structDef('Vector', [
      ['x', 'float'],
      ['y', 'float']
    ]),
    structDef('Matrix', [
      ['m00', 'float'],
      ['m01', 'float'],
      ['m02', 'float'],
      ['m10', 'float'],
      ['m11', 'float'],
      ['m12', 'float']
    ]),
    structDef('ParentIndex', [
      ['guid', 'GUID'],
      ['position', 'string']
    ]),
    structDef('Number', [
      ['value', 'float'],
      ['units', 'NumberUnits']
    ]),
    structDef('ColorStop', [
      ['color', 'Color'],
      ['position', 'float']
    ]),
    structDef('FontName', [
      ['family', 'string'],
      ['style', 'string'],
      ['postscript', 'string']
    ]),
    msgDef('Paint', [
      ['type', 'PaintType', 1],
      ['color', 'Color', 2],
      ['opacity', 'float', 3],
      ['visible', 'bool', 4],
      ['stops', 'ColorStop', 5, true],
      ['transform', 'Matrix', 6]
    ]),
    msgDef('Effect', [
      ['type', 'EffectType', 1],
      ['color', 'Color', 2],
      ['offset', 'Vector', 3],
      ['radius', 'float', 4],
      ['visible', 'bool', 5],
      ['spread', 'float', 6]
    ]),
    msgDef('TextData', [
      ['characters', 'string', 1]
    ]),
    msgDef('Path', [
      ['windingRule', 'WindingRule', 1],
      ['commandsBlob', 'uint', 2],
      ['svgPath', 'string', 3]
    ]),
    msgDef('SymbolData', [
      ['symbolID', 'GUID', 1]
    ]),
    msgDef('VariableModeEntry', [
      ['modeID', 'string', 1],
      ['modeName', 'string', 2],
      ['valueString', 'string', 3]
    ]),
    msgDef('Blob', [
      ['bytes', 'byte', 1, true]
    ]),
    msgDef('NodeChange', [
      ['guid', 'GUID', 1],
      ['parentIndex', 'ParentIndex', 2],
      ['type', 'NodeType', 3],
      ['name', 'string', 4],
      ['visible', 'bool', 5],
      ['opacity', 'float', 6],
      ['size', 'Vector', 7],
      ['transform', 'Matrix', 8],
      ['cornerRadius', 'float', 9],
      ['fillPaints', 'Paint', 10, true],
      ['strokePaints', 'Paint', 11, true],
      ['strokeWeight', 'float', 12],
      ['strokeAlign', 'StrokeAlign', 13],
      ['effects', 'Effect', 14, true],
      ['frameMaskDisabled', 'bool', 15],
      ['backgroundColor', 'Color', 16],
      ['stackMode', 'StackMode', 17],
      ['stackSpacing', 'float', 18],
      ['stackHorizontalPadding', 'float', 19],
      ['stackVerticalPadding', 'float', 20],
      ['stackPaddingRight', 'float', 21],
      ['stackPaddingBottom', 'float', 22],
      ['stackPrimarySizing', 'StackSizing', 23],
      ['stackCounterSizing', 'StackSizing', 24],
      ['stackPrimaryAlignItems', 'StackAlign', 25],
      ['stackCounterAlignItems', 'StackAlign', 26],
      ['textData', 'TextData', 27],
      ['fontSize', 'float', 28],
      ['fontName', 'FontName', 29],
      ['textAlignHorizontal', 'TextAlignHorizontal', 30],
      ['letterSpacing', 'Number', 31],
      ['lineHeight', 'Number', 32],
      ['fillGeometry', 'Path', 33, true],
      ['symbolData', 'SymbolData', 34],
      ['variableResolvedDataType', 'VariableResolvedDataType', 35],
      ['variableSetName', 'string', 36],
      ['variableModes', 'VariableModeEntry', 37, true],
      ['description', 'string', 38]
    ]),
    msgDef('Message', [
      ['type', 'MessageType', 1],
      ['sessionID', 'uint', 2],
      ['ackID', 'uint', 3],
      ['nodeChanges', 'NodeChange', 4, true],
      ['blobs', 'Blob', 5, true]
    ])
  ]
};
