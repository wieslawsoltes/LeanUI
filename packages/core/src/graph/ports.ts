import type { GraphNode, InputType, LeanType, NodePorts, PortDefinition, PortType } from '../types.js';

export function getInputLeanType(inputType: InputType | string): LeanType {
  if (inputType === 'number' || inputType === 'range') return 'Nat';
  if (inputType === 'checkbox') return 'Bool';
  return 'String';
}

const STYLE_IN: PortDefinition = {
  id: 'style',
  label: 'style / shader',
  portType: 'Style',
  accepts: ['Style', 'ShaderPipeline'],
  color: '#e879f9'
};

const RESOURCE_IN: PortDefinition = {
  id: 'res',
  label: 'res : Resource',
  portType: 'Resource',
  accepts: ['Resource'],
  color: '#2dd4bf'
};

const PARENT_IN: PortDefinition = {
  id: 'parent',
  label: 'parent',
  portType: 'VNode',
  accepts: ['VNode'],
  color: '#06b6d4'
};

const CHILDREN_OUT: PortDefinition = {
  id: 'children',
  label: 'children',
  portType: 'VNode',
  color: '#06b6d4'
};

const TEMPLATE_IN: PortDefinition = {
  id: 'template',
  label: 'template : Template',
  portType: 'Template',
  accepts: ['Template'],
  color: '#d946ef'
};

export function getNodePorts(node: GraphNode): NodePorts {
  switch (node.kind) {
    /* Full Lean 4 Language & Proof Layer */
    case 'lean_type':
      return {
        inputs: [
          {
            id: 'deps',
            label: 'deps : Lean',
            portType: 'LeanDecl',
            accepts: ['LeanDecl'],
            color: '#6366f1'
          }
        ],
        outputs: [{ id: 'type', label: `${node.declKind} : Type`, portType: 'LeanDecl', color: '#6366f1' }]
      };
    case 'lean_def': {
      const retPort: PortType =
        node.returnType === 'Nat' || node.returnType === 'Int' || node.returnType === 'String' || node.returnType === 'Bool'
          ? node.returnType
          : 'AnyValue';
      return {
        inputs: [
          { id: 'deps', label: 'deps : Lean', portType: 'LeanDecl', accepts: ['LeanDecl'], color: '#6366f1' },
          {
            id: 'in',
            label: 'args : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'LeanDecl'],
            color: '#8b5cf6'
          }
        ],
        outputs: [
          { id: 'fn', label: `def : Lean`, portType: 'LeanDecl', color: '#6366f1' },
          { id: 'out', label: `out : ${node.returnType || 'Any'}`, portType: retPort, color: '#8b5cf6' }
        ]
      };
    }
    case 'lean_theorem':
      return {
        inputs: [
          {
            id: 'deps',
            label: 'uses : Lean/App',
            portType: 'LeanDecl',
            accepts: ['LeanDecl', 'Nat', 'Int', 'String', 'Bool', 'List', 'Effect', 'VNode', 'Style', 'Resource', 'Template'],
            color: '#10b981'
          }
        ],
        outputs: [
          { id: 'proof', label: `⊢ ${node.declKind}`, portType: 'LeanDecl', color: '#10b981' },
          { id: 'proved', label: 'proved : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'lean_tactic':
      return {
        inputs: [{ id: 'deps', label: 'deps : Lean', portType: 'LeanDecl', accepts: ['LeanDecl'], color: '#a855f7' }],
        outputs: [{ id: 'tactic', label: `${node.declKind} : Tactic`, portType: 'LeanDecl', color: '#a855f7' }]
      };

    /* Domain Object Models, Database/ORM Mapping, Services, DI/IoC & Mocking Layer */
    case 'domain_entity':
      return {
        inputs: [
          {
            id: 'members',
            label: 'fields/methods : Member',
            portType: 'DomainMember',
            accepts: ['DomainMember', 'ServiceMember'],
            color: '#38bdf8'
          },
          {
            id: 'deps',
            label: 'refs : Domain',
            portType: 'DomainModel',
            accepts: ['DomainModel', 'LeanDecl'],
            color: '#0ea5e9'
          },
          RESOURCE_IN
        ],
        outputs: [
          { id: 'model', label: `${node.entityKind} : Domain`, portType: 'DomainModel', color: '#0ea5e9' },
          { id: 'schema', label: 'schema : List', portType: 'List', color: '#0284c7' }
        ]
      };
    case 'domain_field':
      return {
        inputs: [
          {
            id: 'ref',
            label: 'fk : Domain',
            portType: 'DomainModel',
            accepts: ['DomainModel'],
            color: '#0ea5e9'
          }
        ],
        outputs: [
          {
            id: 'field',
            label: `${node.fieldName || 'field'} : ${node.fieldType}`,
            portType: 'DomainMember',
            color: '#38bdf8'
          }
        ]
      };
    case 'db_mapping':
      return {
        inputs: [
          {
            id: 'entity',
            label: 'entity : Domain',
            portType: 'DomainModel',
            accepts: ['DomainModel'],
            color: '#0ea5e9'
          },
          {
            id: 'columns',
            label: 'cols : DbSchema',
            portType: 'DbSchemaPart',
            accepts: ['DbSchemaPart', 'DomainMember'],
            color: '#14b8a6'
          },
          {
            id: 'source',
            label: 'source : List',
            portType: 'List',
            accepts: ['List'],
            color: '#f97316'
          }
        ],
        outputs: [
          { id: 'repo', label: `repo : Service`, portType: 'Service', color: '#8b5cf6' },
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'ddl', label: 'ddl : String', portType: 'String', color: '#14b8a6' }
        ]
      };
    case 'db_column':
      return {
        inputs: [
          { id: 'field', label: 'from : Field', portType: 'DomainMember', accepts: ['DomainMember'], color: '#38bdf8' },
          { id: 'target', label: 'fk : Domain', portType: 'DomainModel', accepts: ['DomainModel'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'col', label: `${node.column || node.property} : DbCol`, portType: 'DbSchemaPart', color: '#14b8a6' }
        ]
      };
    case 'service_contract':
      return {
        inputs: [
          {
            id: 'members',
            label: 'methods : Member',
            portType: 'ServiceMember',
            accepts: ['ServiceMember'],
            color: '#818cf8'
          },
          {
            id: 'models',
            label: 'models : Domain',
            portType: 'DomainModel',
            accepts: ['DomainModel', 'LeanDecl'],
            color: '#0ea5e9'
          }
        ],
        outputs: [
          {
            id: 'contract',
            label: `${node.interfaceName || 'IService'} : Contract`,
            portType: 'ServiceContract',
            color: '#6366f1'
          }
        ]
      };
    case 'service_class':
      return {
        inputs: [
          {
            id: 'contract',
            label: 'implements : Contract',
            portType: 'ServiceContract',
            accepts: ['ServiceContract'],
            color: '#6366f1'
          },
          {
            id: 'members',
            label: 'methods : Member',
            portType: 'ServiceMember',
            accepts: ['ServiceMember'],
            color: '#818cf8'
          },
          {
            id: 'inject',
            label: 'inject : Service',
            portType: 'Service',
            accepts: ['Service'],
            color: '#8b5cf6'
          },
          {
            id: 'data',
            label: 'data : List',
            portType: 'List',
            accepts: ['List', 'DomainModel'],
            color: '#0ea5e9'
          }
        ],
        outputs: [
          { id: 'service', label: `${node.lifetime} : Service`, portType: 'Service', color: '#8b5cf6' },
          { id: 'result', label: 'result : Any', portType: 'AnyValue', color: '#a855f7' }
        ]
      };
    case 'service_method':
      return {
        inputs: [
          { id: 'inject', label: 'uses : Service', portType: 'Service', accepts: ['Service'], color: '#8b5cf6' },
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'method', label: `${node.methodName || 'method'}() : ${node.returnType}`, portType: 'ServiceMember', color: '#818cf8' },
          { id: 'result', label: `out : ${node.returnType}`, portType: node.returnType, color: '#a855f7' }
        ]
      };
    case 'di_container':
      return {
        inputs: [
          {
            id: 'register',
            label: 'register : Service',
            portType: 'Service',
            accepts: ['Service', 'DiBinding'],
            color: '#8b5cf6'
          },
          {
            id: 'bindings',
            label: 'bindings : DiBinding',
            portType: 'DiBinding',
            accepts: ['DiBinding', 'Service'],
            color: '#c084fc'
          },
          {
            id: 'contracts',
            label: 'contracts : Contract',
            portType: 'ServiceContract',
            accepts: ['ServiceContract'],
            color: '#6366f1'
          }
        ],
        outputs: [
          { id: 'resolve', label: `resolve (${node.environment})`, portType: 'Service', color: '#10b981' },
          { id: 'healthy', label: 'healthy : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'di_binding':
      return {
        inputs: [
          { id: 'contract', label: 'token : Contract', portType: 'ServiceContract', accepts: ['ServiceContract'], color: '#6366f1' },
          { id: 'impl', label: 'impl : Service', portType: 'Service', accepts: ['Service'], color: '#8b5cf6' }
        ],
        outputs: [
          { id: 'binding', label: `${node.lifetime} : DiBinding`, portType: 'DiBinding', color: '#c084fc' },
          { id: 'service', label: 'svc : Service', portType: 'Service', color: '#8b5cf6' }
        ]
      };
    case 'di_module':
      return {
        inputs: [
          { id: 'import', label: 'imports : Service', portType: 'Service', accepts: ['Service', 'DiBinding', 'DomainModel', 'ServiceContract'], color: '#a855f7' },
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'module', label: `${node.moduleName || 'Module'} : Service`, portType: 'Service', color: '#a855f7' },
          { id: 'binding', label: 'exports : DiBinding', portType: 'DiBinding', color: '#c084fc' },
          { id: 'model', label: 'models : Domain', portType: 'DomainModel', color: '#0ea5e9' },
          { id: 'contract', label: 'contracts : Contract', portType: 'ServiceContract', color: '#6366f1' }
        ]
      };
    case 'mock_service':
      return {
        inputs: [
          {
            id: 'contract',
            label: 'mocks : Contract',
            portType: 'ServiceContract',
            accepts: ['ServiceContract'],
            color: '#6366f1'
          },
          {
            id: 'stubs',
            label: 'stubs : MockRule',
            portType: 'MockRule',
            accepts: ['MockRule'],
            color: '#fbbf24'
          },
          {
            id: 'models',
            label: 'models : Domain',
            portType: 'DomainModel',
            accepts: ['DomainModel'],
            color: '#0ea5e9'
          }
        ],
        outputs: [
          { id: 'service', label: `mock (${node.mockMode})`, portType: 'Service', color: '#f59e0b' },
          { id: 'calls', label: 'calls : Nat', portType: 'Nat', color: '#f59e0b' }
        ]
      };
    case 'mock_stub':
      return {
        inputs: [
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'stub', label: `${node.method || 'stub'}() : MockRule`, portType: 'MockRule', color: '#fbbf24' }
        ]
      };

    /* ViewModel Layer */
    case 'state':
      return {
        inputs: [{ id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' }],
        outputs: [{ id: 'val', label: `val : ${node.leanType}`, portType: node.leanType, color: '#3b82f6' }]
      };
    case 'collection':
      return {
        inputs: [{ id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' }],
        outputs: [
          { id: 'items', label: `items : List`, portType: 'List', color: '#0ea5e9' },
          { id: 'count', label: 'count : Nat', portType: 'Nat', color: '#3b82f6' }
        ]
      };
    case 'computed':
      return {
        inputs: [
          {
            id: 'in',
            label: 'in : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'LeanDecl'],
            color: '#8b5cf6'
          }
        ],
        outputs: [{ id: 'out', label: `out : ${node.leanType}`, portType: node.leanType, color: '#8b5cf6' }]
      };
    case 'predicate':
      return {
        inputs: [
          {
            id: 'in',
            label: 'in : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'LeanDecl'],
            color: '#ec4899'
          }
        ],
        outputs: [{ id: 'out', label: 'holds : Bool', portType: 'Bool', color: '#ec4899' }]
      };
    case 'action':
      return {
        inputs: [
          { id: 'trigger', label: 'trigger', portType: 'Event', accepts: ['Event'], color: '#f59e0b' },
          { id: 'guard', label: 'guard : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          { id: 'di', label: 'service : DI', portType: 'Service', accepts: ['Service'], color: '#8b5cf6' }
        ],
        outputs: [{ id: 'effect', label: 'effect', portType: 'Effect', color: '#f59e0b' }]
      };
    case 'state_machine':
      return {
        inputs: [
          { id: 'trigger', label: 'event', portType: 'Event', accepts: ['Event'], color: '#f59e0b' },
          { id: 'guard', label: 'guard : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'state', label: 'state : String', portType: 'String', color: '#3b82f6' },
          { id: 'step', label: 'step : Nat', portType: 'Nat', color: '#8b5cf6' },
          { id: 'terminal', label: 'done : Bool', portType: 'Bool', color: '#10b981' },
          { id: 'effect', label: 'effect', portType: 'Effect', color: '#f59e0b' }
        ]
      };
    case 'validator':
      return {
        inputs: [
          {
            id: 'in',
            label: 'in : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'LeanDecl'],
            color: '#ec4899'
          }
        ],
        outputs: [
          { id: 'valid', label: 'valid : Bool', portType: 'Bool', color: '#10b981' },
          { id: 'errorCount', label: 'errors : Nat', portType: 'Nat', color: '#f43f5e' },
          { id: 'firstError', label: 'message : String', portType: 'String', color: '#f59e0b' }
        ]
      };
    case 'invariant':
      return {
        inputs: [
          {
            id: 'check',
            label: 'check',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'LeanDecl'],
            color: '#10b981'
          }
        ],
        outputs: []
      };
    case 'proof_rule':
      return {
        inputs: [
          {
            id: 'subject',
            label: 'subject',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'Effect', 'VNode', 'Style', 'Resource', 'Template', 'LeanDecl'],
            color: '#10b981'
          }
        ],
        outputs: [{ id: 'proved', label: '⊢ Prop', portType: 'Bool', color: '#10b981' }]
      };
    case 'effect':
      return {
        inputs: [{ id: 'run', label: 'run', portType: 'Effect', accepts: ['Effect'], color: '#f97316' }],
        outputs: []
      };
    case 'subprogram':
      return {
        inputs: [
          { id: 'parent', label: 'mount', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          { id: 'trigger', label: 'trigger', portType: 'Event', accepts: ['Event'], color: '#f59e0b' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'out', label: 'ready : Bool', portType: 'Bool', color: '#a855f7' },
          { id: 'service', label: 'di : Service', portType: 'Service', color: '#8b5cf6' },
          { id: 'model', label: 'domain : Domain', portType: 'DomainModel', color: '#0ea5e9' },
          { id: 'draw', label: 'ctx : DrawCmd', portType: 'DrawCmd', color: '#f43f5e' },
          { id: 'scene', label: 'scene : Scene3D', portType: 'Scene3D', color: '#06b6d4' },
          { id: 'doc', label: 'doc : DocBlock', portType: 'DocBlock', color: '#0ea5e9' },
          { id: 'inline', label: 'run : DocInline', portType: 'DocInline', color: '#a855f7' },
          { id: 'band', label: 'band : ReportBand', portType: 'ReportBand', color: '#f59e0b' },
          { id: 'form', label: 'form : FormSection', portType: 'FormSection', color: '#10b981' },
          { id: 'office', label: 'office : OfficePart', portType: 'OfficePart', color: '#2563eb' },
          { id: 'math', label: 'math : MathSignal', portType: 'MathSignal', color: '#06b6d4' },
          { id: 'force', label: 'force : PhysicsForce', portType: 'PhysicsForce', color: '#ef4444' },
          { id: 'body', label: 'body : PhysicsBody', portType: 'PhysicsBody', color: '#f97316' },
          { id: 'field', label: 'field : SchemaField', portType: 'SchemaField', color: '#38bdf8' },
          { id: 'schema', label: 'schema : DataSchema', portType: 'DataSchema', color: '#14b8a6' },
          { id: 'adapter', label: 'db : DataAdapter', portType: 'DataAdapter', color: '#f97316' },
          { id: 'dcsTag', label: 'tag : DcsTag', portType: 'DcsTag', color: '#06b6d4' },
          { id: 'dcsSignal', label: 'sig : DcsSignal', portType: 'DcsSignal', color: '#22c55e' },
          { id: 'dcsLoop', label: 'loop : DcsLoop', portType: 'DcsLoop', color: '#f59e0b' },
          { id: 'shaderExpr', label: 'wgsl : ShaderExpr', portType: 'ShaderExpr', color: '#c084fc' },
          { id: 'shaderStage', label: 'stage : ShaderStage', portType: 'ShaderStage', color: '#a855f7' },
          { id: 'shaderPipeline', label: 'gpu : ShaderPipeline', portType: 'ShaderPipeline', color: '#6366f1' },
          { id: 'gpuBuffer', label: 'buf : GpuBuffer', portType: 'GpuBuffer', color: '#38bdf8' },
          { id: 'denseMatrix', label: 'mat : DenseMatrix', portType: 'DenseMatrix', color: '#0ea5e9' },
          { id: 'numericWorkspace', label: 'ws : NumericWorkspace', portType: 'NumericWorkspace', color: '#2563eb' },
          { id: 'dynamicSignal', label: 'sig : DynamicSignal', portType: 'DynamicSignal', color: '#10b981' },
          { id: 'dynsysModel', label: 'sim : DynSysModel', portType: 'DynSysModel', color: '#0ea5e9' },
          { id: 'designPaint', label: 'paint : DesignPaint', portType: 'DesignPaint', color: '#ec4899' },
          { id: 'designEffect', label: 'fx : DesignEffect', portType: 'DesignEffect', color: '#a855f7' },
          { id: 'designLayout', label: 'auto : DesignLayout', portType: 'DesignLayout', color: '#0ea5e9' },
          { id: 'designVar', label: 'tok : DesignVariable', portType: 'DesignVariable', color: '#f59e0b' },
          { id: 'designLayer', label: 'layer : DesignLayer', portType: 'DesignLayer', color: '#6366f1' }
        ]
      };
    case 'module_ref':
      return node.binding?.ports ?? {
        inputs: [
          { id: 'parent', label: 'mount', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          { id: 'trigger', label: 'dispatch', portType: 'Event', accepts: ['Event'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'out', label: `${node.importedSymbol || 'export'} : ${node.leanType}`, portType: node.leanType, color: '#a855f7' },
          { id: 'effect', label: 'effect', portType: 'Effect', color: '#f59e0b' }
        ]
      };

    /* Design System & Resource Layer (Formally Verified) */
    case 'style':
      return {
        inputs: [],
        outputs: [{ id: 'style', label: `style : Style`, portType: 'Style', color: '#e879f9' }]
      };
    case 'resource':
      return {
        inputs: [],
        outputs: [{ id: 'res', label: `res : Resource`, portType: 'Resource', color: '#2dd4bf' }]
      };
    case 'control_template':
      return {
        inputs: [RESOURCE_IN, STYLE_IN],
        outputs: [{ id: 'template', label: `${node.templateName || 'template'} : Template`, portType: 'Template', color: '#d946ef' }]
      };

    /* ControlTemplate Visual Graph Scope Nodes (Full Main-Canvas Parity) */
    case 'tpl_prop':
      return {
        inputs: [],
        outputs: [
          {
            id: 'val',
            label: `{tpl:${node.propName || node.name}}`,
            portType: 'TemplateBinding',
            color: '#3b82f6'
          }
        ]
      };
    case 'tpl_resource':
      return {
        inputs: [],
        outputs: [
          {
            id: 'val',
            label: `{res:${node.resourceKey || node.name}}`,
            portType: 'TemplateBinding',
            color: '#14b8a6'
          }
        ]
      };
    case 'tpl_part': {
      const inputs: PortDefinition[] = [PARENT_IN];
      if (node.partKind !== 'divider' && node.partKind !== 'content_presenter' && node.partKind !== 'progress') {
        inputs.push({
          id: 'text',
          label: 'text : Bind',
          portType: 'TemplateBinding',
          accepts: ['TemplateBinding', 'String', 'AnyValue'],
          color: '#3b82f6'
        });
      }
      inputs.push(
        {
          id: 'bg',
          label: 'bg : Brush',
          portType: 'TemplateBinding',
          accepts: ['TemplateBinding', 'String', 'AnyValue'],
          color: '#14b8a6'
        },
        {
          id: 'fg',
          label: 'fg : Brush',
          portType: 'TemplateBinding',
          accepts: ['TemplateBinding', 'String', 'AnyValue'],
          color: '#14b8a6'
        },
        {
          id: 'border',
          label: 'border : Brush',
          portType: 'TemplateBinding',
          accepts: ['TemplateBinding', 'String', 'AnyValue'],
          color: '#14b8a6'
        },
        {
          id: 'visible',
          label: 'visible : Prop',
          portType: 'TemplateBinding',
          accepts: ['TemplateBinding', 'Bool', 'AnyValue'],
          color: '#ec4899'
        }
      );
      return {
        inputs,
        outputs: [{ id: 'part', label: 'part : VisualPart', portType: 'TemplatePart', color: '#d946ef' }]
      };
    }
    case 'tpl_trigger':
      return {
        inputs: [
          {
            id: 'bg',
            label: 'bg : Brush',
            portType: 'TemplateBinding',
            accepts: ['TemplateBinding', 'String', 'AnyValue'],
            color: '#14b8a6'
          },
          {
            id: 'fg',
            label: 'fg : Brush',
            portType: 'TemplateBinding',
            accepts: ['TemplateBinding', 'String', 'AnyValue'],
            color: '#14b8a6'
          },
          {
            id: 'border',
            label: 'border : Brush',
            portType: 'TemplateBinding',
            accepts: ['TemplateBinding', 'String', 'AnyValue'],
            color: '#14b8a6'
          }
        ],
        outputs: [{ id: 'trigger', label: `:${node.triggerState} : Trigger`, portType: 'TemplateTrigger', color: '#f59e0b' }]
      };
    case 'tpl_root':
      return {
        inputs: [
          {
            id: 'parts',
            label: 'parts[] : VisualPart',
            portType: 'TemplatePart',
            accepts: ['TemplatePart', 'AnyValue'],
            color: '#d946ef'
          },
          {
            id: 'triggers',
            label: 'triggers[] : Trigger',
            portType: 'TemplateTrigger',
            accepts: ['TemplateTrigger', 'AnyValue'],
            color: '#f59e0b'
          },
          {
            id: 'bg',
            label: 'bg : Brush',
            portType: 'TemplateBinding',
            accepts: ['TemplateBinding', 'String', 'AnyValue'],
            color: '#14b8a6'
          },
          {
            id: 'fg',
            label: 'fg : Brush',
            portType: 'TemplateBinding',
            accepts: ['TemplateBinding', 'String', 'AnyValue'],
            color: '#14b8a6'
          },
          {
            id: 'border',
            label: 'border : Brush',
            portType: 'TemplateBinding',
            accepts: ['TemplateBinding', 'String', 'AnyValue'],
            color: '#14b8a6'
          }
        ],
        outputs: [CHILDREN_OUT]
      };

    /* Data Source & Relational Query Layer (REST, Firebase, MS Access, SQL, Local Files) */
    case 'datasource':
      return {
        inputs: [
          { id: 'refresh', label: 'refresh', portType: 'Event', accepts: ['Event'], color: '#f59e0b' },
          { id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' },
          {
            id: 'param',
            label: 'param : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#0ea5e9'
          }
        ],
        outputs: [
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'count', label: 'count : Nat', portType: 'Nat', color: '#3b82f6' },
          { id: 'loading', label: 'loading : Bool', portType: 'Bool', color: '#ec4899' },
          { id: 'error', label: 'error : String', portType: 'String', color: '#f43f5e' }
        ]
      };
    case 'data_query':
      return {
        inputs: [
          { id: 'source', label: 'source : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' },
          { id: 'joinWith', label: 'join : List', portType: 'List', accepts: ['List'], color: '#0284c7' },
          {
            id: 'filter',
            label: 'filter : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#8b5cf6'
          }
        ],
        outputs: [
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'count', label: 'count : Nat', portType: 'Nat', color: '#3b82f6' },
          { id: 'sum', label: 'sum : Nat', portType: 'Nat', color: '#10b981' }
        ]
      };

    /* Organization & Routing Layer */
    case 'group':
      return { inputs: [], outputs: [] };
    case 'reroute': {
      const pt = node.portType || 'AnyValue';
      return {
        inputs: [
          {
            id: 'in',
            label: 'in',
            portType: pt,
            accepts: [
              'Nat',
              'Int',
              'String',
              'Bool',
              'List',
              'Effect',
              'Event',
              'VNode',
              'Style',
              'Resource',
              'Template',
              'TemplateBinding',
              'TemplatePart',
              'TemplateTrigger',
              'LeanDecl',
              'DomainModel',
              'ServiceContract',
              'Service',
              'DrawShape',
              'DrawCmd',
              'Scene3D',
              'DocBlock',
              'DocInline',
              'DocListItem',
              'DocTablePart',
              'DocStyle',
              'AudioSignal',
              'VideoStream',
              'MediaTimeline',
              'RibbonTab',
              'RibbonGroup',
              'RibbonItem',
              'ReportBand',
              'ReportPart',
              'FormSection',
              'FormField',
              'OfficePart',
              'OfficeDoc',
              'AnyValue'
            ],
            color: '#94a3b8'
          }
        ],
        outputs: [{ id: 'out', label: 'out', portType: pt, color: '#94a3b8' }]
      };
    }
    case 'portal_out':
      return {
        inputs: [
          {
            id: 'in',
            label: `→ ${node.channel}`,
            portType: node.leanType,
            accepts: [node.leanType, 'TemplateBinding', 'TemplatePart', 'TemplateTrigger', 'AnyValue'],
            color: '#14b8a6'
          }
        ],
        outputs: []
      };
    case 'portal_in':
      return {
        inputs: [],
        outputs: [{ id: 'out', label: `${node.channel} : ${node.leanType}`, portType: node.leanType, color: '#14b8a6' }]
      };
    case 'app_preview':
      return {
        inputs: [
          {
            id: 'source',
            label: 'source : View/Mod',
            portType: 'VNode',
            accepts: ['VNode', 'AnyValue', 'Nat', 'Int', 'String', 'Bool', 'List', 'Effect', 'Style', 'Resource', 'Template'],
            color: '#0ea5e9'
          }
        ],
        outputs: [{ id: 'preview', label: 'preview : VNode', portType: 'VNode', color: '#0ea5e9' }]
      };
    case 'template_preview':
      return {
        inputs: [TEMPLATE_IN, RESOURCE_IN, STYLE_IN],
        outputs: [{ id: 'preview', label: 'preview : VNode', portType: 'VNode', color: '#d946ef' }]
      };

    /* View Layer */
    case 'container':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'scroll':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'card':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'modal':
      return {
        inputs: [
          PARENT_IN,
          { id: 'open', label: 'open : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [CHILDREN_OUT, { id: 'onClose', label: 'onClose', portType: 'Event', color: '#f59e0b' }]
      };
    case 'accordion':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'conditional':
      return {
        inputs: [
          PARENT_IN,
          { id: 'when', label: 'when : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' }
        ],
        outputs: [CHILDREN_OUT]
      };
    case 'tabs':
      return {
        inputs: [
          PARENT_IN,
          { id: 'active', label: 'active : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' }
        ],
        outputs: [{ id: 'children', label: 'panels', portType: 'VNode', color: '#06b6d4' }]
      };
    case 'text':
      return {
        inputs: [
          PARENT_IN,
          {
            id: 'text',
            label: 'text : Show',
            portType: 'Display',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: []
      };
    case 'stat':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : Show', portType: 'Display', accepts: ['Nat', 'Int', 'String', 'Bool'], color: '#38bdf8' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'image':
      return {
        inputs: [
          PARENT_IN,
          { id: 'src', label: 'src : String', portType: 'String', accepts: ['String'], color: '#38bdf8' },
          RESOURCE_IN,
          STYLE_IN
        ],
        outputs: []
      };
    case 'input': {
      const expectedT = getInputLeanType(node.inputType);
      const accepts: PortType[] = node.inputType === 'number' || node.inputType === 'range' ? ['Nat', 'Int'] : [expectedT];
      return {
        inputs: [PARENT_IN, { id: 'value', label: `value : ${expectedT}`, portType: expectedT, accepts, color: '#3b82f6' }],
        outputs: []
      };
    }
    case 'slider':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'textarea':
      return {
        inputs: [PARENT_IN, { id: 'value', label: 'value : String', portType: 'String', accepts: ['String'], color: '#3b82f6' }],
        outputs: []
      };
    case 'select':
      return {
        inputs: [PARENT_IN, { id: 'value', label: 'value : String', portType: 'String', accepts: ['String'], color: '#3b82f6' }],
        outputs: []
      };
    case 'toggle':
      return {
        inputs: [PARENT_IN, { id: 'checked', label: 'checked : Bool', portType: 'Bool', accepts: ['Bool'], color: '#3b82f6' }],
        outputs: []
      };
    case 'button':
      return {
        inputs: [
          PARENT_IN,
          { id: 'disabled', label: 'disabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#8b5cf6' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [{ id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }]
      };
    case 'progress':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          { id: 'max', label: 'max : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#8b5cf6' }
        ],
        outputs: []
      };
    case 'alert':
      return {
        inputs: [
          PARENT_IN,
          { id: 'visible', label: 'visible : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          {
            id: 'text',
            label: 'text : Show',
            portType: 'Display',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: []
      };
    case 'list':
      return {
        inputs: [PARENT_IN, { id: 'items', label: 'items : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' }],
        outputs: [{ id: 'onAction', label: 'onAction', portType: 'Event', color: '#f59e0b' }]
      };
    case 'table':
      return {
        inputs: [PARENT_IN, { id: 'rows', label: 'rows : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' }],
        outputs: [{ id: 'onAction', label: 'onAction', portType: 'Event', color: '#f59e0b' }]
      };
    case 'navbar':
      return {
        inputs: [PARENT_IN, STYLE_IN, RESOURCE_IN],
        outputs: []
      };
    case 'badge':
      return {
        inputs: [
          PARENT_IN,
          { id: 'text', label: 'text : Show', portType: 'Display', accepts: ['Nat', 'Int', 'String', 'Bool'], color: '#38bdf8' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: []
      };
    case 'avatar':
      return {
        inputs: [PARENT_IN, STYLE_IN, RESOURCE_IN],
        outputs: []
      };
    case 'divider':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: []
      };
    case 'grid':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'split_view':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'drawer':
      return {
        inputs: [
          PARENT_IN,
          { id: 'open', label: 'open : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [CHILDREN_OUT, { id: 'onClose', label: 'onClose', portType: 'Event', color: '#f59e0b' }]
      };
    case 'nav_rail':
      return {
        inputs: [
          PARENT_IN,
          { id: 'active', label: 'active : String/Nat', portType: 'String', accepts: ['String', 'Nat', 'Int'], color: '#3b82f6' },
          { id: 'collapsed', label: 'collapsed : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [CHILDREN_OUT, { id: 'onSelect', label: 'onSelect', portType: 'Event', color: '#f59e0b' }]
      };
    case 'command_bar':
      return {
        inputs: [
          PARENT_IN,
          { id: 'query', label: 'query : String', portType: 'String', accepts: ['String'], color: '#3b82f6' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [CHILDREN_OUT, { id: 'onCommand', label: 'onCommand', portType: 'Event', color: '#f59e0b' }]
      };
    case 'dock_layout':
      return {
        inputs: [
          PARENT_IN,
          { id: 'activePane', label: 'activePane : String', portType: 'String', accepts: ['String', 'Nat'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: [CHILDREN_OUT]
      };
    case 'dock_pane':
      return {
        inputs: [
          PARENT_IN,
          { id: 'open', label: 'open : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          STYLE_IN
        ],
        outputs: [CHILDREN_OUT, { id: 'onClose', label: 'onClose', portType: 'Event', color: '#f59e0b' }]
      };
    case 'tab_view':
      return {
        inputs: [
          PARENT_IN,
          { id: 'activeTab', label: 'activeTab : Nat/Str', portType: 'Nat', accepts: ['Nat', 'Int', 'String'], color: '#3b82f6' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          CHILDREN_OUT,
          { id: 'onTabChange', label: 'onTabChange', portType: 'Event', color: '#f59e0b' },
          { id: 'onTabAdd', label: 'onTabAdd', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'tab_page':
      return {
        inputs: [
          PARENT_IN,
          { id: 'disabled', label: 'disabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          STYLE_IN
        ],
        outputs: [CHILDREN_OUT]
      };
    case 'chart':
      return {
        inputs: [
          PARENT_IN,
          { id: 'items', label: 'data : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'stepper':
      return {
        inputs: [
          PARENT_IN,
          { id: 'active', label: 'step : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'breadcrumb':
      return {
        inputs: [
          PARENT_IN,
          { id: 'active', label: 'active : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'chip_group':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'selected : String', portType: 'String', accepts: ['String'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'date_picker':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : String', portType: 'String', accepts: ['String'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'color_picker':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'color : String', portType: 'String', accepts: ['String'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'rating':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'stars : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'code_block':
      return {
        inputs: [
          PARENT_IN,
          { id: 'code', label: 'code : Show', portType: 'Display', accepts: ['String', 'Nat', 'Int', 'Bool', 'LeanDecl'], color: '#38bdf8' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'tree_view':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'selected : String', portType: 'String', accepts: ['String'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'templated_control': {
      const extraEvents = (node.templateEvents ?? [])
        .map((ev) => ev.trim())
        .filter((ev) => ev && ev !== 'onClick')
        .map<PortDefinition>((ev) => ({ id: ev, label: ev, portType: 'Event', color: '#f59e0b' }));
      return {
        inputs: [
          PARENT_IN,
          TEMPLATE_IN,
          RESOURCE_IN,
          STYLE_IN,
          {
            id: 'data',
            label: 'data : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#38bdf8'
          },
          { id: 'disabled', label: 'disabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#8b5cf6' }
        ],
        outputs: [CHILDREN_OUT, { id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }, ...extraEvents]
      };
    }

    /* 2D Canvas, Shapes, Low-Level DrawingContext, DrawCmd Nodes & 3D WebGL Graphics Layer */
    case 'shape_2d':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [{ id: 'shape', label: `${node.shapeKind} : DrawShape`, portType: 'DrawShape', color: '#ec4899' }]
      };
    case 'draw_cmd_2d':
      return {
        inputs: [
          { id: 'prev', label: 'prev : DrawFlow', portType: 'DrawFlow', accepts: ['DrawFlow', 'DrawCmd'], color: '#fb7185' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [
          { id: 'next', label: 'next : DrawFlow', portType: 'DrawFlow', color: '#fb7185' },
          { id: 'draw', label: `${node.op} : DrawCmd`, portType: 'DrawCmd', color: '#f43f5e' }
        ]
      };
    case 'draw_group_2d':
      return {
        inputs: [
          { id: 'prev', label: 'prev : DrawFlow', portType: 'DrawFlow', accepts: ['DrawFlow', 'DrawCmd'], color: '#fb7185' },
          { id: 'cmds', label: 'cmds : DrawCmd', portType: 'DrawCmd', accepts: ['DrawCmd', 'DrawFlow'], color: '#f43f5e' },
          { id: 'shapes', label: 'shapes : DrawShape', portType: 'DrawShape', accepts: ['DrawShape'], color: '#ec4899' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'next', label: 'next : DrawFlow', portType: 'DrawFlow', color: '#fb7185' },
          { id: 'draw', label: 'group : DrawCmd', portType: 'DrawCmd', color: '#f43f5e' }
        ]
      };
    case 'drawing_context':
      return {
        inputs: [
          { id: 'cmds', label: 'cmds : DrawCmd', portType: 'DrawCmd', accepts: ['DrawCmd', 'DrawFlow'], color: '#f43f5e' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          { id: 'shapes', label: 'shapes : DrawShape', portType: 'DrawShape', accepts: ['DrawShape'], color: '#ec4899' },
          STYLE_IN
        ],
        outputs: [{ id: 'draw', label: 'ctx : DrawCmd', portType: 'DrawCmd', color: '#f43f5e' }]
      };
    case 'canvas_2d':
      return {
        inputs: [
          PARENT_IN,
          { id: 'shapes', label: 'shapes : DrawShape', portType: 'DrawShape', accepts: ['DrawShape'], color: '#ec4899' },
          { id: 'draw', label: 'ctx : DrawCmd', portType: 'DrawCmd', accepts: ['DrawCmd', 'DrawFlow'], color: '#f43f5e' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [{ id: 'onDraw', label: 'onDraw', portType: 'Event', color: '#f59e0b' }]
      };
    case 'model_3d':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'MathSignal'],
            color: '#38bdf8'
          },
          { id: 'geometry', label: 'geo : Geometry3D', portType: 'Geometry3D', accepts: ['Geometry3D'], color: '#0ea5e9' },
          { id: 'material', label: 'mat : Material3D', portType: 'Material3D', accepts: ['Material3D', 'Shader3D'], color: '#a855f7' },
          STYLE_IN
        ],
        outputs: [{ id: 'scene', label: `${node.primitive} : Scene3D`, portType: 'Scene3D', color: '#06b6d4' }]
      };
    case 'material_3d':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'MathSignal'],
            color: '#38bdf8'
          },
          { id: 'shader', label: 'shader : Shader3D', portType: 'Shader3D', accepts: ['Shader3D'], color: '#c084fc' }
        ],
        outputs: [{ id: 'material', label: `${node.pattern || 'solid'} : Material3D`, portType: 'Material3D', color: '#a855f7' }]
      };
    case 'transform_3d':
      return {
        inputs: [
          { id: 'scene', label: 'children : Scene3D', portType: 'Scene3D', accepts: ['Scene3D'], color: '#06b6d4' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'scene', label: 'xform : Scene3D', portType: 'Scene3D', color: '#06b6d4' }]
      };
    case 'camera_3d':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'camera', label: `${node.cameraMode} : Camera3D`, portType: 'Camera3D', color: '#22d3ee' },
          { id: 'scene', label: 'cam : Scene3D', portType: 'Scene3D', color: '#06b6d4' }
        ]
      };
    case 'light_3d':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'scene', label: `${node.lightKind} : Scene3D`, portType: 'Scene3D', color: '#f59e0b' }]
      };
    case 'viewport_3d':
      return {
        inputs: [
          PARENT_IN,
          { id: 'scene', label: 'scene : Scene3D', portType: 'Scene3D', accepts: ['Scene3D'], color: '#06b6d4' },
          { id: 'camera', label: 'camera : Camera3D', portType: 'Camera3D', accepts: ['Camera3D'], color: '#22d3ee' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [{ id: 'onOrbit', label: 'onOrbit', portType: 'Event', color: '#f59e0b' }]
      };

    /* Rich Text Document Primitives & Composable Document Control */
    case 'doc_section':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#38bdf8'
          },
          { id: 'children', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'DocInline', 'DocListItem'], color: '#0ea5e9' },
          STYLE_IN
        ],
        outputs: [{ id: 'block', label: `H${node.headingLevel || 2} : DocBlock`, portType: 'DocBlock', color: '#0ea5e9' }]
      };
    case 'doc_paragraph':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          { id: 'inlines', label: 'inlines : DocInline', portType: 'DocInline', accepts: ['DocInline'], color: '#a855f7' },
          { id: 'items', label: 'items : DocListItem', portType: 'DocListItem', accepts: ['DocListItem'], color: '#22d3ee' },
          STYLE_IN
        ],
        outputs: [
          { id: 'block', label: `${node.blockKind || 'paragraph'} : DocBlock`, portType: 'DocBlock', color: '#0ea5e9' },
          { id: 'inline', label: 'run : DocInline', portType: 'DocInline', color: '#a855f7' }
        ]
      };
    case 'doc_table':
      return {
        inputs: [
          { id: 'rows', label: 'rows : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' },
          { id: 'rowNodes', label: 'rowNodes : DocTablePart', portType: 'DocTablePart', accepts: ['DocTablePart'], color: '#38bdf8' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [{ id: 'block', label: 'table : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }]
      };
    case 'doc_callout':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          { id: 'inlines', label: 'inlines : DocInline', portType: 'DocInline', accepts: ['DocInline'], color: '#a855f7' },
          STYLE_IN
        ],
        outputs: [{ id: 'block', label: `${node.calloutKind || 'info'} : DocBlock`, portType: 'DocBlock', color: '#14b8a6' }]
      };
    case 'doc_inline':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'inline', label: `${node.inlineKind || 'text'} : DocInline`, portType: 'DocInline', color: '#a855f7' }
        ]
      };
    case 'doc_list_item':
      return {
        inputs: [
          { id: 'inlines', label: 'inlines : DocInline', portType: 'DocInline', accepts: ['DocInline'], color: '#a855f7' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'item', label: 'item : DocListItem', portType: 'DocListItem', color: '#22d3ee' },
          { id: 'block', label: 'list : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };
    case 'doc_table_row':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'row', label: `${node.isHeader ? 'header' : 'row'} : DocTablePart`, portType: 'DocTablePart', color: '#38bdf8' }
        ]
      };
    case 'doc_fragment':
      return {
        inputs: [
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#38bdf8'
          },
          { id: 'children', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'DocInline', 'DocListItem'], color: '#0ea5e9' },
          { id: 'docStyle', label: 'style : DocStyle', portType: 'DocStyle', accepts: ['DocStyle'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'block', label: `${node.fragmentName || 'Fragment'} : DocBlock`, portType: 'DocBlock', color: '#0ea5e9' },
          { id: 'inline', label: 'inlines : DocInline', portType: 'DocInline', color: '#a855f7' }
        ]
      };
    case 'doc_style':
      return {
        inputs: [STYLE_IN],
        outputs: [
          { id: 'docStyle', label: `${node.docTheme}/${node.pageSize} : DocStyle`, portType: 'DocStyle', color: '#ec4899' }
        ]
      };
    case 'rich_document':
      return {
        inputs: [
          PARENT_IN,
          { id: 'blocks', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'DocInline', 'DocListItem'], color: '#0ea5e9' },
          { id: 'docStyle', label: 'style : DocStyle', portType: 'DocStyle', accepts: ['DocStyle'], color: '#ec4899' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#38bdf8'
          },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'onChange', label: 'onChange', portType: 'Event', color: '#f59e0b' },
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' }
        ]
      };

    /* Full Video & Audio Media Stack (Low-Level DSP, Frame-by-Frame & Editors) */
    case 'audio_clip':
      return {
        inputs: [
          {
            id: 'data',
            label: 'mod : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'out', label: `${node.sourceKind} : Audio`, portType: 'AudioSignal', color: '#10b981' }]
      };
    case 'audio_dsp':
      return {
        inputs: [
          { id: 'in', label: 'in : Audio', portType: 'AudioSignal', accepts: ['AudioSignal'], color: '#10b981' },
          {
            id: 'data',
            label: 'mod : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'out', label: `${node.dspKind} : Audio`, portType: 'AudioSignal', color: '#10b981' }]
      };
    case 'audio_editor':
      return {
        inputs: [
          PARENT_IN,
          { id: 'audio', label: 'audio : Audio', portType: 'AudioSignal', accepts: ['AudioSignal'], color: '#10b981' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' },
          { id: 'onPlay', label: 'onPlay', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'video_clip':
      return {
        inputs: [
          {
            id: 'data',
            label: 'mod : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'out', label: `${node.sourceKind} : Video`, portType: 'VideoStream', color: '#6366f1' }]
      };
    case 'video_dsp':
      return {
        inputs: [
          { id: 'in', label: 'in : Video', portType: 'VideoStream', accepts: ['VideoStream'], color: '#6366f1' },
          {
            id: 'data',
            label: 'mod : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'out', label: `${node.dspKind} : Video`, portType: 'VideoStream', color: '#6366f1' }]
      };
    case 'video_editor':
      return {
        inputs: [
          PARENT_IN,
          { id: 'video', label: 'video : Video', portType: 'VideoStream', accepts: ['VideoStream'], color: '#6366f1' },
          { id: 'audio', label: 'audio : Audio', portType: 'AudioSignal', accepts: ['AudioSignal'], color: '#10b981' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN
        ],
        outputs: [
          { id: 'onFrame', label: 'onFrame', portType: 'Event', color: '#f59e0b' },
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'ribbon':
      return {
        inputs: [
          PARENT_IN,
          { id: 'tabs', label: 'tabs : RibbonTab', portType: 'RibbonTab', accepts: ['RibbonTab'], color: '#2563eb' },
          { id: 'qat', label: 'qat : RibbonItem', portType: 'RibbonItem', accepts: ['RibbonItem'], color: '#0284c7' },
          { id: 'activeTab', label: 'activeTab : String', portType: 'String', accepts: ['String'], color: '#14b8a6' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          { id: 'template', label: 'template : Template', portType: 'Template', accepts: ['Template'], color: '#ec4899' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onTabChange', label: 'onTabChange', portType: 'Event', color: '#f59e0b' },
          { id: 'onCommand', label: 'onCommand', portType: 'Event', color: '#10b981' },
          { id: 'onBackstageAction', label: 'onBackstage', portType: 'Event', color: '#8b5cf6' }
        ]
      };
    case 'ribbon_tab':
      return {
        inputs: [
          { id: 'groups', label: 'groups : RibbonGroup', portType: 'RibbonGroup', accepts: ['RibbonGroup'], color: '#7c3aed' },
          { id: 'visible', label: 'visible : Bool', portType: 'Bool', accepts: ['Bool'], color: '#f97316' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [{ id: 'out', label: `${node.label || 'Tab'} : RibbonTab`, portType: 'RibbonTab', color: '#2563eb' }]
      };
    case 'ribbon_group':
      return {
        inputs: [
          { id: 'items', label: 'items : RibbonItem', portType: 'RibbonItem', accepts: ['RibbonItem'], color: '#0284c7' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: [
          { id: 'out', label: `${node.label || 'Group'} : RibbonGroup`, portType: 'RibbonGroup', color: '#7c3aed' },
          { id: 'onDialogLaunch', label: 'onDialog', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'ribbon_button':
      return {
        inputs: [
          { id: 'checked', label: 'checked : Bool', portType: 'Bool', accepts: ['Bool'], color: '#f97316' },
          { id: 'disabled', label: 'disabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ef4444' },
          {
            id: 'value',
            label: 'value : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          { id: 'template', label: 'template : Template', portType: 'Template', accepts: ['Template'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'out', label: `${node.buttonKind} : RibbonItem`, portType: 'RibbonItem', color: '#0284c7' },
          { id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'ribbon_gallery':
      return {
        inputs: [
          { id: 'selected', label: 'selected : String', portType: 'String', accepts: ['String'], color: '#14b8a6' },
          {
            id: 'data',
            label: 'bind : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          { id: 'template', label: 'template : Template', portType: 'Template', accepts: ['Template'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'out', label: `Gallery : RibbonItem`, portType: 'RibbonItem', color: '#0284c7' },
          { id: 'onSelect', label: 'onSelect', portType: 'Event', color: '#f59e0b' }
        ]
      };

    /* Data-Driven Reporting, Provable Forms & Full Office OpenXML / PDF Suite */
    case 'report_document':
      return {
        inputs: [
          PARENT_IN,
          { id: 'bands', label: 'bands : ReportBand', portType: 'ReportBand', accepts: ['ReportBand', 'DocBlock', 'ReportPart'], color: '#f59e0b' },
          { id: 'data', label: 'rows : List', portType: 'List', accepts: ['List', 'Nat', 'Int', 'String', 'Bool'], color: '#0ea5e9' },
          { id: 'docStyle', label: 'style : DocStyle', portType: 'DocStyle', accepts: ['DocStyle'], color: '#ec4899' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'office', label: 'report : OfficePart', portType: 'OfficePart', color: '#2563eb' },
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'report_band':
      return {
        inputs: [
          { id: 'data', label: 'rows : List', portType: 'List', accepts: ['List', 'Nat', 'Int', 'String', 'Bool'], color: '#0ea5e9' },
          { id: 'parts', label: 'parts : ReportPart', portType: 'ReportPart', accepts: ['ReportPart', 'DocBlock', 'DocInline', 'DrawCmd', 'Scene3D'], color: '#fbbf24' },
          { id: 'blocks', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'ReportPart'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'band', label: `${node.bandKind} : ReportBand`, portType: 'ReportBand', color: '#f59e0b' },
          { id: 'block', label: 'block : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };
    case 'report_field':
      return {
        inputs: [
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'part', label: `${node.fieldKind} : ReportPart`, portType: 'ReportPart', color: '#fbbf24' },
          { id: 'inline', label: 'run : DocInline', portType: 'DocInline', color: '#a855f7' },
          { id: 'val', label: 'val : Any', portType: 'AnyValue', color: '#38bdf8' }
        ]
      };
    case 'report_chart':
      return {
        inputs: [
          { id: 'data', label: 'rows : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'part', label: `${node.chartKind} : ReportPart`, portType: 'ReportPart', color: '#f97316' },
          { id: 'block', label: 'chart : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };
    case 'form_builder':
      return {
        inputs: [
          PARENT_IN,
          { id: 'sections', label: 'sections : FormSection', portType: 'FormSection', accepts: ['FormSection', 'FormField'], color: '#10b981' },
          { id: 'fields', label: 'fields : FormField', portType: 'FormField', accepts: ['FormField'], color: '#34d399' },
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' },
          { id: 'di', label: 'di : Service', portType: 'Service', accepts: ['Service'], color: '#8b5cf6' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'onSubmit', label: 'onSubmit', portType: 'Event', color: '#f59e0b' },
          { id: 'onChange', label: 'onChange', portType: 'Event', color: '#10b981' },
          { id: 'valid', label: 'valid : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'form_section':
      return {
        inputs: [
          { id: 'fields', label: 'fields : FormField', portType: 'FormField', accepts: ['FormField', 'FormSection'], color: '#34d399' },
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'section', label: `Step ${node.stepOrder || 1} : FormSection`, portType: 'FormSection', color: '#10b981' },
          { id: 'block', label: 'block : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };
    case 'form_field':
      return {
        inputs: [
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'MathSignal'], color: '#38bdf8' },
          { id: 'rules', label: 'rules : FormRule', portType: 'FormRule', accepts: ['FormRule'], color: '#f43f5e' }
        ],
        outputs: [
          { id: 'field', label: `${node.fieldType} : FormField`, portType: 'FormField', color: '#34d399' },
          { id: 'val', label: `${node.fieldKey || 'val'} : Any`, portType: 'AnyValue', color: '#38bdf8' },
          { id: 'valid', label: 'valid : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'office_document':
      return {
        inputs: [
          PARENT_IN,
          { id: 'parts', label: 'parts : OfficePart', portType: 'OfficePart', accepts: ['OfficePart', 'DocBlock', 'ReportBand', 'ReportPart', 'FormSection'], color: '#2563eb' },
          { id: 'blocks', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'OfficePart'], color: '#0ea5e9' },
          { id: 'data', label: 'rows : List', portType: 'List', accepts: ['List', 'Nat', 'Int', 'String', 'Bool'], color: '#38bdf8' },
          { id: 'docStyle', label: 'style : DocStyle', portType: 'DocStyle', accepts: ['DocStyle'], color: '#ec4899' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'doc', label: `${node.officeFormat.toUpperCase()} : OfficeDoc`, portType: 'OfficeDoc', color: '#2563eb' },
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'office_sheet':
      return {
        inputs: [
          { id: 'rows', label: 'rows : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' },
          { id: 'cells', label: 'cells : OfficePart', portType: 'OfficePart', accepts: ['OfficePart'], color: '#22c55e' },
          { id: 'rowNodes', label: 'rowNodes : DocTablePart', portType: 'DocTablePart', accepts: ['DocTablePart'], color: '#38bdf8' },
          { id: 'parts', label: 'parts : ReportPart', portType: 'ReportPart', accepts: ['ReportPart'], color: '#fbbf24' }
        ],
        outputs: [
          { id: 'part', label: `${node.sheetName || 'Sheet'} : OfficePart`, portType: 'OfficePart', color: '#16a34a' },
          { id: 'block', label: 'table : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };
    case 'office_slide':
      return {
        inputs: [
          { id: 'blocks', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'OfficePart', 'ReportPart', 'DrawCmd', 'Scene3D'], color: '#0ea5e9' },
          { id: 'parts', label: 'parts : ReportPart', portType: 'ReportPart', accepts: ['ReportPart', 'DocBlock', 'OfficePart'], color: '#fbbf24' },
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'part', label: `${node.slideLayout} : OfficePart`, portType: 'OfficePart', color: '#ea580c' },
          { id: 'block', label: 'slide : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };
    case 'office_section':
      return {
        inputs: [
          { id: 'blocks', label: 'blocks : DocBlock', portType: 'DocBlock', accepts: ['DocBlock', 'ReportBand', 'ReportPart', 'FormSection', 'OfficePart'], color: '#0ea5e9' },
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'List'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'part', label: `H${node.headingLevel || 1} : OfficePart`, portType: 'OfficePart', color: '#2563eb' },
          { id: 'block', label: 'sec : DocBlock', portType: 'DocBlock', color: '#0ea5e9' }
        ]
      };

    /* Atomic Math Primitives -> Higher-Level Physics Engine & Cross-Domain Atoms */
    case 'math_const':
      return {
        inputs: [],
        outputs: [
          { id: 'val', label: `${node.constKind} : MathSignal`, portType: 'MathSignal', color: '#06b6d4' }
        ]
      };
    case 'math_op':
      return {
        inputs: [
          { id: 'a', label: 'a : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' },
          { id: 'b', label: 'b : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' },
          { id: 'c', label: 'c : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'out', label: `${node.op} : MathSignal`, portType: 'MathSignal', color: '#06b6d4' }
        ]
      };
    case 'physics_force':
      return {
        inputs: [
          { id: 'mag', label: 'mag : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' },
          { id: 'dir', label: 'dir : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'force', label: `${node.forceKind} : PhysicsForce`, portType: 'PhysicsForce', color: '#ef4444' }
        ]
      };
    case 'physics_body':
      return {
        inputs: [
          { id: 'forces', label: 'forces : Force', portType: 'PhysicsForce', accepts: ['PhysicsForce'], color: '#ef4444' },
          { id: 'math', label: 'kinematics : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'body', label: `${node.bodyShape} : PhysicsBody`, portType: 'PhysicsBody', color: '#f97316' },
          { id: 'draw', label: 'shape : DrawShape', portType: 'DrawShape', color: '#f472b6' }
        ]
      };
    case 'physics_world':
      return {
        inputs: [
          PARENT_IN,
          { id: 'bodies', label: 'bodies : PhysicsBody', portType: 'PhysicsBody', accepts: ['PhysicsBody'], color: '#f97316' },
          { id: 'forces', label: 'forces : PhysicsForce', portType: 'PhysicsForce', accepts: ['PhysicsForce'], color: '#ef4444' },
          { id: 'dt', label: 'dt : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'onStep', label: 'onStep', portType: 'Event', color: '#10b981' },
          { id: 'onCollide', label: 'onCollide', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'mesh_vertex_3d':
      return {
        inputs: [
          { id: 'math', label: 'pos : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'geo', label: `${node.primKind} : Geometry3D`, portType: 'Geometry3D', color: '#0ea5e9' }
        ]
      };
    case 'shader_op_3d':
      return {
        inputs: [
          { id: 'a', label: 'in : Shader3D', portType: 'Shader3D', accepts: ['Shader3D', 'MathSignal'], color: '#c084fc' },
          { id: 'math', label: 'param : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'shader', label: `${node.shaderOp} : Shader3D`, portType: 'Shader3D', color: '#c084fc' }
        ]
      };
    case 'audio_osc':
      return {
        inputs: [
          { id: 'freq', label: 'freq : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' },
          { id: 'gain', label: 'gain : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'out', label: `${node.oscKind} : AudioSignal`, portType: 'AudioSignal', color: '#10b981' }
        ]
      };
    case 'video_pixel_op':
      return {
        inputs: [
          { id: 'in', label: 'in : VideoStream', portType: 'VideoStream', accepts: ['VideoStream'], color: '#6366f1' },
          { id: 'math', label: 'param : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'out', label: `${node.pixelOp} : VideoStream`, portType: 'VideoStream', color: '#818cf8' }
        ]
      };
    case 'ribbon_command':
      return {
        inputs: [
          { id: 'enabled', label: 'enabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#10b981' }
        ],
        outputs: [
          { id: 'out', label: `${node.role} : RibbonItem`, portType: 'RibbonItem', color: '#38bdf8' },
          { id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'office_cell':
      return {
        inputs: [
          { id: 'val', label: 'val : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'MathSignal'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'cell', label: `${node.cellRef || 'A1'} : OfficePart`, portType: 'OfficePart', color: '#22c55e' }
        ]
      };
    case 'office_run':
      return {
        inputs: [
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'MathSignal'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'run', label: 'run : OfficePart', portType: 'OfficePart', color: '#60a5fa' },
          { id: 'inline', label: 'inline : DocInline', portType: 'DocInline', color: '#a855f7' }
        ]
      };
    case 'form_rule':
      return {
        inputs: [
          { id: 'val', label: 'check : Any', portType: 'AnyValue', accepts: ['Nat', 'Int', 'String', 'Bool', 'MathSignal'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'rule', label: `${node.ruleKind} : FormRule`, portType: 'FormRule', color: '#f43f5e' },
          { id: 'valid', label: 'valid : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'ui_atom':
      return {
        inputs: [
          PARENT_IN,
          { id: 'text', label: 'text', portType: 'Display', accepts: ['Nat', 'Int', 'String', 'Bool', 'Display', 'MathSignal', 'Resource', 'TemplateBinding'], color: '#38bdf8' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'children', label: 'children : VNode', portType: 'VNode', color: '#06b6d4' },
          { id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }
        ]
      };

    /* Extensible Custom Data Sources & Visual Relational / Document DB Schemas */
    case 'schema_field':
      return {
        inputs: [],
        outputs: [
          { id: 'field', label: `${node.fieldName || 'col'} : ${node.fieldType}`, portType: 'SchemaField', color: '#38bdf8' }
        ]
      };
    case 'schema_relation':
      return {
        inputs: [
          { id: 'target', label: 'target : DataSchema', portType: 'DataSchema', accepts: ['DataSchema'], color: '#14b8a6' }
        ],
        outputs: [
          { id: 'constraint', label: `${node.relationKind} : Constraint`, portType: 'SchemaConstraint', color: '#f43f5e' }
        ]
      };
    case 'schema_index':
      return {
        inputs: [],
        outputs: [
          { id: 'constraint', label: `${node.indexKind} : Constraint`, portType: 'SchemaConstraint', color: '#fb7185' }
        ]
      };
    case 'data_seed':
      return {
        inputs: [],
        outputs: [
          { id: 'rows', label: `seed (${node.rows?.length || node.virtualCount}) : List`, portType: 'List', color: '#10b981' },
          { id: 'seed', label: 'seed : SchemaField', portType: 'SchemaField', color: '#34d399' }
        ]
      };
    case 'data_schema':
      return {
        inputs: [
          { id: 'fields', label: 'fields : SchemaField', portType: 'SchemaField', accepts: ['SchemaField', 'DomainMember', 'DbSchemaPart'], color: '#38bdf8' },
          { id: 'constraints', label: 'keys : Constraint', portType: 'SchemaConstraint', accepts: ['SchemaConstraint'], color: '#f43f5e' },
          { id: 'seeds', label: 'seeds : List', portType: 'List', accepts: ['List', 'SchemaField'], color: '#10b981' }
        ],
        outputs: [
          { id: 'schema', label: `${node.tableName || 'Table'} : DataSchema`, portType: 'DataSchema', color: '#14b8a6' },
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' }
        ]
      };
    case 'custom_datasource':
      return {
        inputs: [
          { id: 'schemas', label: 'schemas : DataSchema', portType: 'DataSchema', accepts: ['DataSchema'], color: '#14b8a6' },
          { id: 'seeds', label: 'seeds : List', portType: 'List', accepts: ['List'], color: '#10b981' }
        ],
        outputs: [
          { id: 'adapter', label: `${node.driverKind} : DataAdapter`, portType: 'DataAdapter', color: '#f97316' },
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'initScript', label: 'init : String', portType: 'String', color: '#a855f7' }
        ]
      };
    case 'data_migration':
      return {
        inputs: [
          { id: 'schemas', label: 'schemas : DataSchema', portType: 'DataSchema', accepts: ['DataSchema'], color: '#14b8a6' },
          { id: 'adapter', label: 'db : DataAdapter', portType: 'DataAdapter', accepts: ['DataAdapter'], color: '#f97316' }
        ],
        outputs: [
          { id: 'initScript', label: `${node.targetDialect} : String`, portType: 'String', color: '#a855f7' },
          { id: 'adapter', label: 'migrated : DataAdapter', portType: 'DataAdapter', color: '#f97316' }
        ]
      };
    case 'db_workbench':
      return {
        inputs: [
          PARENT_IN,
          { id: 'adapter', label: 'db : DataAdapter', portType: 'DataAdapter', accepts: ['DataAdapter'], color: '#f97316' },
          { id: 'schemas', label: 'schemas : DataSchema', portType: 'DataSchema', accepts: ['DataSchema'], color: '#14b8a6' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [
          { id: 'rows', label: 'activeRows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'onMutate', label: 'onMutate', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'fsm_state_atom':
      return {
        inputs: [
          { id: 'prev', label: 'from : FsmAtom', portType: 'FsmAtom', accepts: ['FsmAtom', 'Event'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'atom', label: `${node.stateKey || 'State'} : FsmAtom`, portType: 'FsmAtom', color: '#f59e0b' },
          { id: 'active', label: 'active : Bool', portType: 'Bool', color: '#ec4899' }
        ]
      };
    case 'query_op_atom':
      return {
        inputs: [
          { id: 'source', label: 'in : List | QueryOp', portType: 'QueryOp', accepts: ['List', 'QueryOp', 'DataSchema'], color: '#0284c7' }
        ],
        outputs: [
          { id: 'op', label: `${node.opKind} : QueryOp`, portType: 'QueryOp', color: '#0284c7' },
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' }
        ]
      };
    case 'style_prop_atom':
      return {
        inputs: [
          { id: 'chain', label: 'prev : StyleProp', portType: 'StyleProp', accepts: ['StyleProp', 'Style'], color: '#14b8a6' }
        ],
        outputs: [
          { id: 'prop', label: `${node.propKey || node.propKind} : StyleProp`, portType: 'StyleProp', color: '#14b8a6' },
          { id: 'style', label: 'style : Style', portType: 'Style', color: '#2dd4bf' }
        ]
      };
    case 'ui_event_atom':
      return {
        inputs: [
          { id: 'target', label: 'target : VNode', portType: 'VNode', accepts: ['VNode', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'evt', label: `${node.eventKind} : UiEvent`, portType: 'UiEvent', color: '#f59e0b' },
          { id: 'event', label: 'fire : Event', portType: 'Event', color: '#fbbf24' }
        ]
      };
    case 'chart_series_atom':
      return {
        inputs: [
          { id: 'data', label: 'data : List | Math', portType: 'List', accepts: ['List', 'MathSignal', 'Nat', 'Int'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'mark', label: `${node.markKind} : ChartMark`, portType: 'ChartMark', color: '#f97316' }
        ]
      };
    case 'lean_axiom_atom':
      return {
        inputs: [
          { id: 'ctx', label: 'ctx : LeanAtom', portType: 'LeanAtom', accepts: ['LeanAtom', 'LeanDecl'], color: '#6366f1' }
        ],
        outputs: [
          { id: 'atom', label: `${node.atomKind} : LeanAtom`, portType: 'LeanAtom', color: '#6366f1' },
          { id: 'decl', label: 'decl : LeanDecl', portType: 'LeanDecl', color: '#818cf8' }
        ]
      };
    case 'audio_sample_atom':
      return {
        inputs: [
          { id: 'in', label: 'in : AudioSignal', portType: 'AudioSignal', accepts: ['AudioSignal', 'MathSignal'], color: '#10b981' }
        ],
        outputs: [
          { id: 'out', label: `${node.atomKind} : Audio`, portType: 'AudioSignal', color: '#10b981' }
        ]
      };
    case 'video_frame_atom':
      return {
        inputs: [
          { id: 'in', label: 'in : VideoStream', portType: 'VideoStream', accepts: ['VideoStream', 'DrawCmd'], color: '#818cf8' }
        ],
        outputs: [
          { id: 'out', label: `${node.atomKind} : Video`, portType: 'VideoStream', color: '#818cf8' }
        ]
      };
    case 'dcs_tag_atom':
      return {
        inputs: [
          { id: 'raw', label: 'in : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'MathSignal', 'Nat', 'Int'], color: '#22c55e' }
        ],
        outputs: [
          { id: 'tag', label: `${node.tagId || 'TAG'} : DcsTag`, portType: 'DcsTag', color: '#06b6d4' },
          { id: 'pv', label: `PV (${node.unit}) : DcsSignal`, portType: 'DcsSignal', color: '#22c55e' }
        ]
      };
    case 'dcs_signal_atom':
      return {
        inputs: [
          { id: 'in', label: 'in : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'DcsTag', 'MathSignal', 'Nat', 'Int'], color: '#22c55e' },
          { id: 'in2', label: 'aux : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'DcsTag', 'MathSignal'], color: '#14b8a6' }
        ],
        outputs: [
          { id: 'out', label: `${node.opKind} : DcsSignal`, portType: 'DcsSignal', color: '#22c55e' }
        ]
      };
    case 'dcs_interlock_atom':
      return {
        inputs: [
          { id: 'pv', label: 'pv : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'DcsTag', 'DcsAlarm', 'Bool'], color: '#ef4444' }
        ],
        outputs: [
          { id: 'trip', label: `${node.silLevel} Trip : DcsAlarm`, portType: 'DcsAlarm', color: '#ef4444' },
          { id: 'safeMv', label: 'safeMV : DcsSignal', portType: 'DcsSignal', color: '#f97316' }
        ]
      };
    case 'dcs_alarm_atom':
      return {
        inputs: [
          { id: 'pv', label: 'pv : DcsTag | Signal', portType: 'DcsSignal', accepts: ['DcsTag', 'DcsSignal', 'MathSignal'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'alarm', label: `${node.condition} [${node.priority}]`, portType: 'DcsAlarm', color: '#ef4444' }
        ]
      };
    case 'dcs_mimic_atom':
      return {
        inputs: [
          { id: 'tag', label: 'bind : DcsTag | Loop', portType: 'DcsTag', accepts: ['DcsTag', 'DcsSignal', 'DcsLoop', 'DcsAlarm'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'symbol', label: `${node.symbolKind} : Mimic`, portType: 'DcsMimic', color: '#38bdf8' }
        ]
      };
    case 'dcs_pid_controller':
      return {
        inputs: [
          { id: 'pv', label: 'PV : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'DcsTag', 'MathSignal'], color: '#22c55e' },
          { id: 'spExt', label: 'SP_CAS : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'DcsTag', 'MathSignal'], color: '#38bdf8' },
          { id: 'ff', label: 'FF : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'MathSignal'], color: '#a855f7' },
          { id: 'trip', label: 'SIS : DcsAlarm', portType: 'DcsAlarm', accepts: ['DcsAlarm'], color: '#ef4444' }
        ],
        outputs: [
          { id: 'mv', label: `MV [${node.mode}] : Signal`, portType: 'DcsSignal', color: '#f59e0b' },
          { id: 'loop', label: `${node.controllerTag} : DcsLoop`, portType: 'DcsLoop', color: '#0ea5e9' }
        ]
      };
    case 'dcs_process_plant':
      return {
        inputs: [
          { id: 'mv', label: 'MV : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'MathSignal'], color: '#f59e0b' },
          { id: 'dist', label: 'Load : DcsSignal', portType: 'DcsSignal', accepts: ['DcsSignal', 'MathSignal'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'pv', label: `PV (${node.unit}) : Signal`, portType: 'DcsSignal', color: '#22c55e' },
          { id: 'tag', label: `${node.plantTag} : DcsTag`, portType: 'DcsTag', color: '#06b6d4' }
        ]
      };
    case 'dcs_control_loop':
      return {
        inputs: [
          { id: 'tags', label: 'tags : DcsTag', portType: 'DcsTag', accepts: ['DcsTag', 'DcsSignal'], color: '#06b6d4' },
          { id: 'alarms', label: 'SIS/Alm : DcsAlarm', portType: 'DcsAlarm', accepts: ['DcsAlarm'], color: '#ef4444' },
          { id: 'cascade', label: 'master : DcsLoop', portType: 'DcsLoop', accepts: ['DcsLoop', 'DcsSignal'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'loop', label: `${node.loopTag} : DcsLoop`, portType: 'DcsLoop', color: '#f59e0b' },
          { id: 'pv', label: 'PV : DcsSignal', portType: 'DcsSignal', color: '#22c55e' },
          { id: 'mv', label: 'MV : DcsSignal', portType: 'DcsSignal', color: '#fb923c' }
        ]
      };
    case 'dcs_historian':
      return {
        inputs: [
          { id: 'loops', label: 'loops : DcsLoop', portType: 'DcsLoop', accepts: ['DcsLoop', 'DcsTag', 'DcsSignal'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'history', label: 'trends : List', portType: 'List', color: '#0ea5e9' },
          { id: 'tag', label: 'hist : DcsTag', portType: 'DcsTag', color: '#06b6d4' }
        ]
      };
    case 'dcs_mimic_screen':
      return {
        inputs: [
          { id: 'symbols', label: 'P&ID : DcsMimic', portType: 'DcsMimic', accepts: ['DcsMimic', 'DrawCmd'], color: '#38bdf8' },
          { id: 'loops', label: 'loops : DcsLoop', portType: 'DcsLoop', accepts: ['DcsLoop', 'DcsTag', 'DcsAlarm'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'mimic', label: `${node.level} : DcsMimic`, portType: 'DcsMimic', color: '#06b6d4' }
        ]
      };
    case 'hmi_dcs_console':
      return {
        inputs: [
          PARENT_IN,
          { id: 'mimics', label: 'mimics : DcsMimic', portType: 'DcsMimic', accepts: ['DcsMimic'], color: '#38bdf8' },
          { id: 'loops', label: 'loops : DcsLoop', portType: 'DcsLoop', accepts: ['DcsLoop', 'DcsTag'], color: '#f59e0b' },
          { id: 'alarms', label: 'alarms : DcsAlarm', portType: 'DcsAlarm', accepts: ['DcsAlarm'], color: '#ef4444' },
          { id: 'historian', label: 'hist : List', portType: 'List', accepts: ['List', 'DcsTag'], color: '#0ea5e9' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onTrip', label: 'onTrip', portType: 'Event', color: '#ef4444' },
          { id: 'onAck', label: 'onAck', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'hmi_trend_historian':
      return {
        inputs: [
          PARENT_IN,
          { id: 'historian', label: 'hist : List | Loop', portType: 'List', accepts: ['List', 'DcsLoop', 'DcsTag', 'DcsSignal'], color: '#0ea5e9' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' }
        ]
      };
    /* Full WGSL-First Shader & GPU Pipeline (Vertex, Pixel/Fragment, Compute & UI Pipeline) */
    case 'shader_uniform_atom':
      return {
        inputs: [
          { id: 'bind', label: 'val : State | Math', portType: 'AnyValue', accepts: ['Nat', 'Int', 'Bool', 'String', 'MathSignal', 'DcsSignal', 'AnyValue'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'uniform', label: `@b(${node.bindingIndex}) ${node.uniformName} : ${node.wgslType}`, portType: 'ShaderUniform', color: '#a855f7' },
          { id: 'expr', label: 'expr : ShaderExpr', portType: 'ShaderExpr', color: '#c084fc' }
        ]
      };
    case 'shader_expr_atom':
      return {
        inputs: [
          { id: 'a', label: 'a : ShaderExpr | Math', portType: 'ShaderExpr', accepts: ['ShaderExpr', 'ShaderUniform', 'MathSignal', 'Shader3D', 'Nat', 'Int'], color: '#c084fc' },
          { id: 'b', label: 'b : ShaderExpr | Math', portType: 'ShaderExpr', accepts: ['ShaderExpr', 'ShaderUniform', 'MathSignal', 'Shader3D', 'Nat', 'Int'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'out', label: `${node.outputVar} : ${node.wgslType}`, portType: 'ShaderExpr', color: '#c084fc' }
        ]
      };
    case 'shader_vertex_attr_atom':
      return {
        inputs: [],
        outputs: [
          { id: 'attr', label: `@loc(${node.location}) ${node.attrName}`, portType: 'ShaderExpr', color: '#38bdf8' }
        ]
      };
    case 'shader_buffer_atom':
      return {
        inputs: [
          { id: 'source', label: 'physics / data', portType: 'GpuBuffer', accepts: ['GpuBuffer', 'PhysicsBody', 'PhysicsForce', 'List', 'MathSignal'], color: '#f97316' }
        ],
        outputs: [
          { id: 'buffer', label: `${node.bufferName}[${node.elementCount}] : GpuBuf`, portType: 'GpuBuffer', color: '#38bdf8' },
          { id: 'uniform', label: `@b(${node.bindingIndex}) : Uniform`, portType: 'ShaderUniform', color: '#a855f7' }
        ]
      };
    case 'shader_workgroup_atom':
      return {
        inputs: [],
        outputs: [
          { id: 'wg', label: `@wg(${node.sizeX},${node.sizeY},${node.sizeZ})`, portType: 'ShaderExpr', color: '#f59e0b' }
        ]
      };
    case 'shader_vertex_stage':
      return {
        inputs: [
          { id: 'attrs', label: 'attrs : ShaderExpr', portType: 'ShaderExpr', accepts: ['ShaderExpr', 'Geometry3D', 'MathSignal'], color: '#38bdf8' },
          { id: 'uniforms', label: 'uniforms : Uniform', portType: 'ShaderUniform', accepts: ['ShaderUniform', 'GpuBuffer'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'stage', label: `@vertex ${node.entryPoint}`, portType: 'ShaderStage', color: '#0ea5e9' }
        ]
      };
    case 'shader_fragment_stage':
      return {
        inputs: [
          { id: 'exprs', label: 'wgsl : ShaderExpr', portType: 'ShaderExpr', accepts: ['ShaderExpr', 'Shader3D', 'MathSignal'], color: '#c084fc' },
          { id: 'uniforms', label: 'uniforms : Uniform', portType: 'ShaderUniform', accepts: ['ShaderUniform', 'GpuBuffer'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'stage', label: `@fragment ${node.entryPoint}`, portType: 'ShaderStage', color: '#ec4899' }
        ]
      };
    case 'shader_compute_stage':
      return {
        inputs: [
          { id: 'workgroup', label: 'wg : Workgroup', portType: 'ShaderExpr', accepts: ['ShaderExpr', 'MathSignal'], color: '#f59e0b' },
          { id: 'buffers', label: 'buffers : GpuBuf', portType: 'GpuBuffer', accepts: ['GpuBuffer', 'ShaderUniform', 'PhysicsBody', 'PhysicsForce'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'stage', label: `@compute ${node.entryPoint}`, portType: 'ShaderStage', color: '#10b981' },
          { id: 'buffer', label: 'out : GpuBuffer', portType: 'GpuBuffer', color: '#38bdf8' }
        ]
      };
    case 'shader_pipeline':
      return {
        inputs: [
          { id: 'vertex', label: 'vs : @vertex', portType: 'ShaderStage', accepts: ['ShaderStage'], color: '#0ea5e9' },
          { id: 'fragment', label: 'fs : @fragment', portType: 'ShaderStage', accepts: ['ShaderStage'], color: '#ec4899' },
          { id: 'compute', label: 'cs : @compute', portType: 'ShaderStage', accepts: ['ShaderStage'], color: '#10b981' },
          { id: 'uniforms', label: 'bindGroup : Uniform', portType: 'ShaderUniform', accepts: ['ShaderUniform', 'GpuBuffer'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'pipeline', label: `${node.pipelineName} : GPU`, portType: 'ShaderPipeline', color: '#6366f1' },
          { id: 'style', label: 'uiStyle : Style', portType: 'Style', color: '#e879f9' }
        ]
      };
    case 'ui_shader_effect':
      return {
        inputs: [
          { id: 'pipeline', label: 'gpu : Pipeline', portType: 'ShaderPipeline', accepts: ['ShaderPipeline', 'ShaderStage'], color: '#6366f1' },
          { id: 'uniforms', label: 'uniforms : Uniform', portType: 'ShaderUniform', accepts: ['ShaderUniform', 'MathSignal', 'Nat', 'Int'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'effect', label: `${node.effectKind} : ShaderUI`, portType: 'ShaderPipeline', color: '#d946ef' },
          { id: 'style', label: 'style : Style', portType: 'Style', color: '#e879f9' }
        ]
      };
    case 'ui_shader_surface':
      return {
        inputs: [
          PARENT_IN,
          { id: 'pipeline', label: 'gpu : Pipeline', portType: 'ShaderPipeline', accepts: ['ShaderPipeline', 'ShaderStage'], color: '#6366f1' },
          { id: 'uniforms', label: 'uniforms : Uniform', portType: 'ShaderUniform', accepts: ['ShaderUniform', 'GpuBuffer', 'MathSignal'], color: '#a855f7' },
          STYLE_IN
        ],
        outputs: [
          CHILDREN_OUT,
          { id: 'onFrame', label: 'onFrame', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'shader_compute_studio':
      return {
        inputs: [
          PARENT_IN,
          { id: 'pipeline', label: 'compute : GPU', portType: 'ShaderPipeline', accepts: ['ShaderPipeline', 'ShaderStage'], color: '#10b981' },
          { id: 'buffers', label: 'buffers : GpuBuf', portType: 'GpuBuffer', accepts: ['GpuBuffer', 'PhysicsBody', 'PhysicsForce'], color: '#38bdf8' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onDispatch', label: 'onDispatch', portType: 'Event', color: '#10b981' }
        ]
      };
    /* Matrix Engine & Dynamic Systems Hardware-Accelerated (WebGPU + SIMD) Layer */
    case 'matrix_array_atom':
      return {
        inputs: [
          { id: 'sizeIn', label: 'dims : Math', portType: 'MathSignal', accepts: ['MathSignal', 'Nat', 'Int', 'List'], color: '#f97316' }
        ],
        outputs: [
          { id: 'matrix', label: `${node.varName}[${node.rows}×${node.cols}]`, portType: 'DenseMatrix', color: '#0ea5e9' },
          { id: 'buffer', label: 'gpu : GpuBuf', portType: 'GpuBuffer', color: '#38bdf8' }
        ]
      };
    case 'matrix_op_atom':
      return {
        inputs: [
          { id: 'a', label: 'A : Matrix', portType: 'DenseMatrix', accepts: ['DenseMatrix', 'MathSignal', 'Nat', 'Int', 'List', 'DynamicSignal'], color: '#0ea5e9' },
          { id: 'b', label: 'B : Matrix', portType: 'DenseMatrix', accepts: ['DenseMatrix', 'MathSignal', 'Nat', 'Int', 'List', 'DynamicSignal'], color: '#0ea5e9' },
          { id: 'kernel', label: 'gpu : Kernel', portType: 'ComputeKernel', accepts: ['ComputeKernel', 'ShaderStage'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'result', label: `${node.outputVar} = ${node.opKind}`, portType: 'DenseMatrix', color: '#2563eb' },
          { id: 'signal', label: 'val : Math', portType: 'MathSignal', color: '#f97316' }
        ]
      };
    case 'compute_gpu_kernel_atom':
      return {
        inputs: [
          { id: 'data', label: 'in : Matrix/Buf', portType: 'DenseMatrix', accepts: ['DenseMatrix', 'GpuBuffer', 'DynamicSignal', 'MathSignal'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'kernel', label: `@compute ${node.kernelKind}`, portType: 'ComputeKernel', color: '#a855f7' },
          { id: 'stage', label: 'wgsl : Stage', portType: 'ShaderStage', color: '#10b981' }
        ]
      };
    case 'dynsys_signal_atom':
      return {
        inputs: [
          { id: 'workspace', label: 'fromWS : Mat', portType: 'DenseMatrix', accepts: ['DenseMatrix', 'NumericWorkspace', 'MathSignal', 'Nat', 'Int'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'sig', label: `${node.signalName} (${node.sourceKind})`, portType: 'DynamicSignal', color: '#10b981' },
          { id: 'val', label: 'out : Math', portType: 'MathSignal', color: '#f97316' }
        ]
      };
    case 'dynsys_block_atom':
      return {
        inputs: [
          { id: 'in', label: 'u(t) : Signal', portType: 'DynamicSignal', accepts: ['DynamicSignal', 'MathSignal', 'DenseMatrix', 'Nat', 'Int', 'DcsSignal'], color: '#10b981' },
          { id: 'in2', label: 'fb(t) : Signal', portType: 'DynamicSignal', accepts: ['DynamicSignal', 'MathSignal', 'DenseMatrix', 'Nat', 'Int', 'DcsSignal'], color: '#10b981' }
        ],
        outputs: [
          { id: 'out', label: `y(t) : ${node.blockKind}`, portType: 'DynamicSignal', color: '#06b6d4' },
          { id: 'val', label: 'out : Math', portType: 'MathSignal', color: '#f97316' }
        ]
      };
    case 'matrix_script':
      return {
        inputs: [
          { id: 'workspace', label: 'ws : Workspace', portType: 'NumericWorkspace', accepts: ['NumericWorkspace', 'DenseMatrix'], color: '#2563eb' },
          { id: 'matrices', label: 'vars : Matrix', portType: 'DenseMatrix', accepts: ['DenseMatrix', 'MathSignal', 'Nat', 'Int', 'List'], color: '#0ea5e9' },
          { id: 'kernel', label: 'gpu : Kernel', portType: 'ComputeKernel', accepts: ['ComputeKernel', 'ShaderStage'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'workspace', label: `${node.scriptName} : WS`, portType: 'NumericWorkspace', color: '#2563eb' },
          { id: 'result', label: 'out : Matrix', portType: 'DenseMatrix', color: '#0ea5e9' }
        ]
      };
    case 'numeric_workspace':
      return {
        inputs: [
          { id: 'matrices', label: 'vars : Matrix', portType: 'DenseMatrix', accepts: ['DenseMatrix', 'NumericWorkspace', 'MathSignal', 'List'], color: '#0ea5e9' },
          { id: 'kernels', label: 'gpu : Kernel', portType: 'ComputeKernel', accepts: ['ComputeKernel', 'ShaderPipeline'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'workspace', label: `${node.workspaceName} : WS`, portType: 'NumericWorkspace', color: '#2563eb' },
          { id: 'matrix', label: 'ans : Matrix', portType: 'DenseMatrix', color: '#0ea5e9' }
        ]
      };
    case 'dynsys_subsystem':
      return {
        inputs: [
          { id: 'in', label: 'In1 : Signal', portType: 'DynamicSignal', accepts: ['DynamicSignal', 'MathSignal', 'DenseMatrix'], color: '#10b981' },
          { id: 'in2', label: 'In2 : Signal', portType: 'DynamicSignal', accepts: ['DynamicSignal', 'MathSignal', 'DenseMatrix'], color: '#10b981' },
          { id: 'workspace', label: 'mask : WS', portType: 'NumericWorkspace', accepts: ['NumericWorkspace', 'DenseMatrix'], color: '#2563eb' }
        ],
        outputs: [
          { id: 'out', label: `${node.subsystemName} : Sig`, portType: 'DynamicSignal', color: '#06b6d4' }
        ]
      };
    case 'ode_solver':
      return {
        inputs: [
          { id: 'kernel', label: 'gpu : RK4', portType: 'ComputeKernel', accepts: ['ComputeKernel', 'ShaderStage'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'solver', label: `${node.solverKind}`, portType: 'DynSysModel', color: '#f59e0b' }
        ]
      };
    case 'dynsys_model':
      return {
        inputs: [
          { id: 'signals', label: 'blocks : Sig', portType: 'DynamicSignal', accepts: ['DynamicSignal', 'MathSignal', 'DcsLoop'], color: '#10b981' },
          { id: 'solver', label: 'solver : ODE', portType: 'DynSysModel', accepts: ['DynSysModel', 'ComputeKernel'], color: '#f59e0b' },
          { id: 'workspace', label: 'ws : Matrix Engine', portType: 'NumericWorkspace', accepts: ['NumericWorkspace', 'DenseMatrix'], color: '#2563eb' }
        ],
        outputs: [
          { id: 'model', label: `${node.modelName} : Sim`, portType: 'DynSysModel', color: '#0ea5e9' },
          { id: 'out', label: 'y(t) : Signal', portType: 'DynamicSignal', color: '#06b6d4' }
        ]
      };
    case 'matrix_workbench_view':
      return {
        inputs: [
          PARENT_IN,
          { id: 'workspace', label: 'ws : Matrix Engine', portType: 'NumericWorkspace', accepts: ['NumericWorkspace', 'DenseMatrix'], color: '#2563eb' },
          { id: 'kernels', label: 'gpu : Kernel', portType: 'ComputeKernel', accepts: ['ComputeKernel', 'ShaderPipeline'], color: '#a855f7' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onRun', label: 'onRun', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'dynsys_scope_view':
      return {
        inputs: [
          PARENT_IN,
          { id: 'model', label: 'sim : Model', portType: 'DynSysModel', accepts: ['DynSysModel', 'DynamicSignal'], color: '#0ea5e9' },
          { id: 'signals', label: 'ch : Signal', portType: 'DynamicSignal', accepts: ['DynamicSignal', 'MathSignal'], color: '#10b981' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onStep', label: 'onStep', portType: 'Event', color: '#f59e0b' }
        ]
      };

    /* Vector Design, Auto-Layout, Variables & Bidirectional Artboard Nodes (12 Kinds) */
    case 'design_paint_atom':
      return {
        inputs: [
          { id: 'varIn', label: 'token : Var', portType: 'DesignVariable', accepts: ['DesignVariable', 'Resource', 'Style'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'paint', label: `${node.paintRole} : Paint`, portType: 'DesignPaint', color: '#ec4899' },
          { id: 'style', label: 'style : Style', portType: 'Style', color: '#d946ef' }
        ]
      };
    case 'design_effect_atom':
      return {
        inputs: [
          { id: 'varIn', label: 'token : Var', portType: 'DesignVariable', accepts: ['DesignVariable', 'MathSignal'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'effect', label: `${node.effectType} : FX`, portType: 'DesignEffect', color: '#a855f7' }
        ]
      };
    case 'design_vector_atom':
      return {
        inputs: [
          { id: 'paint', label: 'paint : Paint', portType: 'DesignPaint', accepts: ['DesignPaint', 'DesignVariable', 'Style'], color: '#ec4899' },
          { id: 'effect', label: 'fx : Effect', portType: 'DesignEffect', accepts: ['DesignEffect'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'layer', label: `${node.shapeKind} : Layer`, portType: 'DesignLayer', color: '#6366f1' },
          { id: 'draw', label: 'vec : DrawShape', portType: 'DrawShape', color: '#ec4899' }
        ]
      };
    case 'design_layout_atom':
      return {
        inputs: [
          { id: 'varIn', label: 'gap : Var', portType: 'DesignVariable', accepts: ['DesignVariable', 'Nat', 'MathSignal'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'layout', label: `${node.layoutMode} : AutoLayout`, portType: 'DesignLayout', color: '#0ea5e9' }
        ]
      };
    case 'design_variable_atom':
      return {
        inputs: [],
        outputs: [
          { id: 'variable', label: `${node.tokenName} : ${node.varType}`, portType: 'DesignVariable', color: '#f59e0b' },
          { id: 'res', label: 'res : Resource', portType: 'Resource', color: '#eab308' }
        ]
      };
    case 'design_frame':
      return {
        inputs: [
          { id: 'children', label: 'children : Layer', portType: 'DesignLayer', accepts: ['DesignLayer', 'VNode', 'TemplatePart'], color: '#6366f1' },
          { id: 'layout', label: 'auto : Layout', portType: 'DesignLayout', accepts: ['DesignLayout'], color: '#0ea5e9' },
          { id: 'paint', label: 'paint : Paint', portType: 'DesignPaint', accepts: ['DesignPaint', 'DesignVariable', 'Style'], color: '#ec4899' },
          { id: 'effect', label: 'fx : Effect', portType: 'DesignEffect', accepts: ['DesignEffect'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'layer', label: `${node.frameName} : Frame`, portType: 'DesignLayer', color: '#6366f1' },
          { id: 'vnode', label: 'ui : VNode', portType: 'VNode', color: '#06b6d4' }
        ]
      };
    case 'design_text':
      return {
        inputs: [
          { id: 'data', label: 'bind : Any', portType: 'AnyValue', accepts: ['String', 'Nat', 'Int', 'Bool', 'Display', 'DesignVariable'], color: '#38bdf8' },
          { id: 'paint', label: 'ink : Paint', portType: 'DesignPaint', accepts: ['DesignPaint', 'DesignVariable', 'Style'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'layer', label: `T : Layer`, portType: 'DesignLayer', color: '#6366f1' }
        ]
      };
    case 'design_component':
      return {
        inputs: [
          { id: 'children', label: 'parts : Layer', portType: 'DesignLayer', accepts: ['DesignLayer', 'VNode', 'TemplatePart'], color: '#6366f1' },
          { id: 'layout', label: 'auto : Layout', portType: 'DesignLayout', accepts: ['DesignLayout'], color: '#0ea5e9' },
          { id: 'paint', label: 'paint : Paint', portType: 'DesignPaint', accepts: ['DesignPaint', 'DesignVariable', 'Style'], color: '#ec4899' },
          { id: 'effect', label: 'fx : Effect', portType: 'DesignEffect', accepts: ['DesignEffect'], color: '#a855f7' }
        ],
        outputs: [
          { id: 'layer', label: `❖ ${node.componentName}`, portType: 'DesignLayer', color: '#8b5cf6' },
          { id: 'tpl', label: 'tpl : Template', portType: 'Template', color: '#d946ef' }
        ]
      };
    case 'design_instance':
      return {
        inputs: [
          { id: 'master', label: 'master : Comp', portType: 'DesignLayer', accepts: ['DesignLayer', 'Template'], color: '#8b5cf6' },
          { id: 'paint', label: 'ovr : Paint', portType: 'DesignPaint', accepts: ['DesignPaint', 'DesignVariable'], color: '#ec4899' }
        ],
        outputs: [
          { id: 'layer', label: `◇ ${node.instanceName}`, portType: 'DesignLayer', color: '#a855f7' }
        ]
      };
    case 'design_page':
      return {
        inputs: [
          { id: 'layers', label: 'frames : Layer', portType: 'DesignLayer', accepts: ['DesignLayer', 'VNode', 'Template'], color: '#6366f1' },
          { id: 'variables', label: 'tokens : Var', portType: 'DesignVariable', accepts: ['DesignVariable', 'Resource', 'Style'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'layer', label: `${node.pageName} : Page`, portType: 'DesignLayer', color: '#2563eb' }
        ]
      };
    case 'design_artboard_view':
      return {
        inputs: [
          PARENT_IN,
          { id: 'page', label: 'page : Design', portType: 'DesignLayer', accepts: ['DesignLayer', 'Template'], color: '#6366f1' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onSelect', label: 'onSelect', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'design_system_board':
      return {
        inputs: [
          PARENT_IN,
          { id: 'page', label: 'system : Design', portType: 'DesignLayer', accepts: ['DesignLayer', 'DesignVariable', 'Template'], color: '#8b5cf6' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onExport', label: 'onExport', portType: 'Event', color: '#10b981' }
        ]
      };
    case 'os_clipboard_atom':
      return {
        inputs: [
          { id: 'permission', label: 'perm : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' },
          { id: 'writeVal', label: 'write : String', portType: 'String', accepts: ['String', 'AnyValue'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'capability', label: `${node.mimeFormat} : Clip`, portType: 'OsCapability', color: '#06b6d4' },
          { id: 'text', label: 'text : String', portType: 'String', color: '#38bdf8' }
        ]
      };
    case 'os_picker_atom':
      return {
        inputs: [
          { id: 'permission', label: 'perm : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' },
          { id: 'trigger', label: 'open : Event', portType: 'Event', accepts: ['Event'], color: '#fb7185' }
        ],
        outputs: [
          { id: 'capability', label: `${node.pickerKind} : Picker`, portType: 'OsCapability', color: '#0ea5e9' },
          { id: 'selection', label: 'files : List', portType: 'List', color: '#34d399' }
        ]
      };
    case 'os_window_atom':
      return {
        inputs: [
          { id: 'content', label: 'view : VNode', portType: 'VNode', accepts: ['VNode', 'DesignLayer'], color: '#6366f1' },
          { id: 'titleIn', label: 'title : String', portType: 'String', accepts: ['String', 'AnyValue'], color: '#38bdf8' }
        ],
        outputs: [
          { id: 'window', label: `${node.windowTitle} : Win`, portType: 'OsWindow', color: '#3b82f6' },
          { id: 'onFocus', label: 'onFocus', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'os_permission_atom':
      return {
        inputs: [
          { id: 'request', label: 'req : Event', portType: 'Event', accepts: ['Event'], color: '#fb7185' }
        ],
        outputs: [
          { id: 'permission', label: `${node.capability} : Perm`, portType: 'OsPermission', color: '#f59e0b' },
          { id: 'granted', label: 'granted : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'hw_device_atom':
      return {
        inputs: [
          { id: 'permission', label: 'perm : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' },
          { id: 'cmd', label: 'tx : String', portType: 'String', accepts: ['String', 'AnyValue', 'Event'], color: '#0ea5e9' }
        ],
        outputs: [
          { id: 'device', label: `${node.deviceKind} : HW`, portType: 'HwDevice', color: '#10b981' },
          { id: 'stream', label: 'rx : String', portType: 'String', color: '#34d399' }
        ]
      };
    case 'mobile_touch_atom':
      return {
        inputs: [
          { id: 'permission', label: 'perm : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' },
          { id: 'trigger', label: 'pulse : Event', portType: 'Event', accepts: ['Event'], color: '#fb7185' }
        ],
        outputs: [
          { id: 'touch', label: `${node.inputKind} : Touch`, portType: 'MobileTouch', color: '#a855f7' },
          { id: 'onGesture', label: 'onGesture', portType: 'Event', color: '#ec4899' }
        ]
      };
    case 'os_shell_controller':
      return {
        inputs: [
          { id: 'windows', label: 'wins : Win', portType: 'OsWindow', accepts: ['OsWindow'], color: '#3b82f6' },
          { id: 'capabilities', label: 'os : Cap', portType: 'OsCapability', accepts: ['OsCapability', 'OsPermission'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'shell', label: `${node.appId} : Shell`, portType: 'OsCapability', color: '#2563eb' },
          { id: 'onDeepLink', label: 'onDeepLink', portType: 'Event', color: '#f59e0b' }
        ]
      };
    case 'hw_peripheral_hub':
      return {
        inputs: [
          { id: 'devices', label: 'hw : Device', portType: 'HwDevice', accepts: ['HwDevice'], color: '#10b981' },
          { id: 'permissions', label: 'perms : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'hub', label: `${node.hubName} : Hub`, portType: 'HwDevice', color: '#059669' },
          { id: 'onPacket', label: 'onPacket', portType: 'Event', color: '#34d399' }
        ]
      };
    case 'mobile_sensor_hub':
      return {
        inputs: [
          { id: 'touches', label: 'in : Touch', portType: 'MobileTouch', accepts: ['MobileTouch'], color: '#a855f7' },
          { id: 'permissions', label: 'perms : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'mobile', label: `${node.profileName} : Mob`, portType: 'MobileTouch', color: '#9333ea' },
          { id: 'onMotion', label: 'onMotion', portType: 'Event', color: '#ec4899' }
        ]
      };
    case 'os_notification_channel':
      return {
        inputs: [
          { id: 'permission', label: 'perm : Perm', portType: 'OsPermission', accepts: ['OsPermission'], color: '#f59e0b' },
          { id: 'trigger', label: 'notify : Event', portType: 'Event', accepts: ['Event'], color: '#fb7185' }
        ],
        outputs: [
          { id: 'channel', label: `${node.channelId} : Notif`, portType: 'OsCapability', color: '#f97316' },
          { id: 'onAction', label: 'onAction', portType: 'Event', color: '#fb923c' }
        ]
      };
    case 'os_integration_workbench':
      return {
        inputs: [
          PARENT_IN,
          { id: 'shell', label: 'shell : OS', portType: 'OsCapability', accepts: ['OsCapability', 'OsWindow', 'OsPermission'], color: '#2563eb' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onOsEvent', label: 'onOsEvent', portType: 'Event', color: '#06b6d4' }
        ]
      };
    case 'hw_mobile_workbench':
      return {
        inputs: [
          PARENT_IN,
          { id: 'hub', label: 'hw : Device', portType: 'HwDevice', accepts: ['HwDevice', 'MobileTouch', 'OsPermission'], color: '#10b981' },
          { id: 'mobile', label: 'touch : Mob', portType: 'MobileTouch', accepts: ['MobileTouch', 'OsPermission'], color: '#a855f7' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onHwEvent', label: 'onHwEvent', portType: 'Event', color: '#ec4899' }
        ]
      };
    case 'ui_animation_atom':
      return {
        inputs: [{ id: 'chain', label: 'chain : Motion', portType: 'UiMotion', accepts: ['UiMotion'], color: '#8b5cf6' }],
        outputs: [{ id: 'motion', label: 'motion : Motion', portType: 'UiMotion', color: '#8b5cf6' }]
      };
    case 'ui_route_atom':
      return {
        inputs: [{ id: 'guard', label: 'guard : Bool', portType: 'Bool', accepts: ['Bool'], color: '#f59e0b' }],
        outputs: [{ id: 'route', label: 'route : Route', portType: 'UiRoute', color: '#3b82f6' }]
      };
    case 'ui_shortcut_atom':
      return {
        inputs: [],
        outputs: [
          { id: 'shortcut', label: 'shortcut : Key', portType: 'UiShortcut', color: '#06b6d4' },
          { id: 'onTrigger', label: 'onTrigger', portType: 'Event', color: '#06b6d4' }
        ]
      };
    case 'ui_a11y_atom':
      return {
        inputs: [],
        outputs: [{ id: 'a11y', label: 'a11y : A11y', portType: 'UiA11y', color: '#10b981' }]
      };
    case 'ui_locale_atom':
      return {
        inputs: [],
        outputs: [{ id: 'locale', label: 'locale : i18n', portType: 'UiLocale', color: '#14b8a6' }]
      };
    case 'ui_breakpoint_atom':
      return {
        inputs: [],
        outputs: [{ id: 'overlay', label: 'bp : Layout', portType: 'UiOverlay', color: '#f59e0b' }]
      };
    case 'ui_overlay_atom':
      return {
        inputs: [{ id: 'trigger', label: 'open : Event', portType: 'Event', accepts: ['Event', 'Bool'], color: '#ec4899' }],
        outputs: [{ id: 'overlay', label: 'overlay : UI', portType: 'UiOverlay', color: '#ec4899' }]
      };
    case 'ui_motion_controller':
      return {
        inputs: [{ id: 'motion', label: 'anims : Motion', portType: 'UiMotion', accepts: ['UiMotion'], color: '#8b5cf6' }],
        outputs: [{ id: 'motion', label: 'motion : Motion', portType: 'UiMotion', color: '#8b5cf6' }]
      };
    case 'ui_router_controller':
      return {
        inputs: [{ id: 'routes', label: 'routes : Route', portType: 'UiRoute', accepts: ['UiRoute'], color: '#3b82f6' }],
        outputs: [
          { id: 'currentPath', label: 'path : String', portType: 'String', color: '#3b82f6' },
          { id: 'onNavigate', label: 'onNavigate', portType: 'Event', color: '#3b82f6' }
        ]
      };
    case 'ui_a11y_i18n_controller':
      return {
        inputs: [
          { id: 'a11y', label: 'a11y : A11y', portType: 'UiA11y', accepts: ['UiA11y'], color: '#10b981' },
          { id: 'locales', label: 'locales : i18n', portType: 'UiLocale', accepts: ['UiLocale'], color: '#14b8a6' },
          { id: 'shortcuts', label: 'keys : Key', portType: 'UiShortcut', accepts: ['UiShortcut'], color: '#06b6d4' }
        ],
        outputs: [
          { id: 'locale', label: 'locale : String', portType: 'String', color: '#14b8a6' },
          { id: 'isRtl', label: 'rtl : Bool', portType: 'Bool', color: '#10b981' }
        ]
      };
    case 'ui_async_boundary':
      return {
        inputs: [{ id: 'source', label: 'async : Any', portType: 'AnyValue', accepts: ['AnyValue', 'List', 'Effect'], color: '#f97316' }],
        outputs: [
          { id: 'isLoading', label: 'loading : Bool', portType: 'Bool', color: '#f97316' },
          { id: 'onRetry', label: 'onRetry', portType: 'Event', color: '#f97316' }
        ]
      };
    case 'ui_responsive_shell':
      return {
        inputs: [
          { id: 'breakpoints', label: 'bp : Layout', portType: 'UiOverlay', accepts: ['UiOverlay'], color: '#f59e0b' },
          { id: 'overlays', label: 'overlays : UI', portType: 'UiOverlay', accepts: ['UiOverlay'], color: '#ec4899' }
        ],
        outputs: [{ id: 'breakpoint', label: 'bp : String', portType: 'String', color: '#f59e0b' }]
      };
    case 'ui_virtual_list':
      return {
        inputs: [
          PARENT_IN,
          { id: 'items', label: 'items : List', portType: 'List', accepts: ['List', 'AnyValue'], color: '#0ea5e9' },
          STYLE_IN
        ],
        outputs: [
          { id: 'onRefresh', label: 'onRefresh', portType: 'Event', color: '#0ea5e9' },
          { id: 'onSwipe', label: 'onSwipe', portType: 'Event', color: '#a855f7' }
        ]
      };
    case 'ui_framework_workbench':
      return {
        inputs: [
          PARENT_IN,
          { id: 'motion', label: 'motion', portType: 'UiMotion', accepts: ['UiMotion'], color: '#8b5cf6' },
          { id: 'route', label: 'router', portType: 'UiRoute', accepts: ['UiRoute'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: [{ id: 'onUxEvent', label: 'onUxEvent', portType: 'Event', color: '#0891b2' }]
      };
    // Automated Testing, Visual Diff, Tree Diff & E2E Graph Model (12 Kinds)
    case 'test_locator_atom':
      return {
        inputs: [{ id: 'target', label: 'target : VNode', portType: 'VNode', accepts: ['VNode', 'AnyValue'], color: '#06b6d4' }],
        outputs: [{ id: 'locator', label: 'locator : TestLocator', portType: 'TestLocator', color: '#06b6d4' }]
      };
    case 'test_action_atom':
      return {
        inputs: [
          { id: 'locator', label: 'locator : TestLocator', portType: 'TestLocator', accepts: ['TestLocator'], color: '#06b6d4' },
          { id: 'prev', label: 'prev : TestStep', portType: 'TestStep', accepts: ['TestStep', 'TestFixture'], color: '#3b82f6' }
        ],
        outputs: [{ id: 'step', label: 'step : TestStep', portType: 'TestStep', color: '#3b82f6' }]
      };
    case 'test_assert_atom':
      return {
        inputs: [
          { id: 'step', label: 'after : TestStep', portType: 'TestStep', accepts: ['TestStep', 'TestFixture', 'TestLocator'], color: '#10b981' },
          { id: 'locator', label: 'locator : TestLocator', portType: 'TestLocator', accepts: ['TestLocator', 'AnyValue'], color: '#06b6d4' }
        ],
        outputs: [{ id: 'assertion', label: 'assert : TestAssert', portType: 'TestAssert', color: '#10b981' }]
      };
    case 'test_snapshot_atom':
      return {
        inputs: [{ id: 'step', label: 'after : TestStep', portType: 'TestStep', accepts: ['TestStep', 'TestFixture', 'TestAssert'], color: '#a855f7' }],
        outputs: [{ id: 'snapshot', label: 'snap : TestSnapshot', portType: 'TestSnapshot', color: '#a855f7' }]
      };
    case 'test_fixture_atom':
      return {
        inputs: [],
        outputs: [{ id: 'fixture', label: 'fixture : TestFixture', portType: 'TestFixture', color: '#f59e0b' }]
      };
    case 'test_driver_atom':
      return {
        inputs: [],
        outputs: [{ id: 'driver', label: 'driver : TestDriver', portType: 'TestDriver', color: '#6366f1' }]
      };
    case 'test_scenario':
      return {
        inputs: [
          { id: 'fixture', label: 'fixture', portType: 'TestFixture', accepts: ['TestFixture'], color: '#f59e0b' },
          { id: 'steps', label: 'steps', portType: 'TestStep', accepts: ['TestStep'], color: '#3b82f6' },
          { id: 'asserts', label: 'asserts', portType: 'TestAssert', accepts: ['TestAssert'], color: '#10b981' },
          { id: 'snapshots', label: 'snaps', portType: 'TestSnapshot', accepts: ['TestSnapshot'], color: '#a855f7' }
        ],
        outputs: [{ id: 'scenario', label: 'scenario : TestScenario', portType: 'TestScenario', color: '#10b981' }]
      };
    case 'test_suite':
      return {
        inputs: [
          { id: 'driver', label: 'driver', portType: 'TestDriver', accepts: ['TestDriver'], color: '#6366f1' },
          { id: 'scenarios', label: 'scenarios', portType: 'TestScenario', accepts: ['TestScenario'], color: '#10b981' }
        ],
        outputs: [{ id: 'report', label: 'report : TestReport', portType: 'TestReport', color: '#22c55e' }]
      };
    case 'test_e2e_flow':
      return {
        inputs: [
          { id: 'fixture', label: 'fixture', portType: 'TestFixture', accepts: ['TestFixture'], color: '#f59e0b' },
          { id: 'driver', label: 'driver', portType: 'TestDriver', accepts: ['TestDriver'], color: '#6366f1' }
        ],
        outputs: [{ id: 'scenario', label: 'e2e : TestScenario', portType: 'TestScenario', color: '#0ea5e9' }]
      };
    case 'test_visual_oracle':
      return {
        inputs: [{ id: 'snapshots', label: 'snaps', portType: 'TestSnapshot', accepts: ['TestSnapshot', 'TestStep'], color: '#a855f7' }],
        outputs: [
          { id: 'assertion', label: 'diffOk : TestAssert', portType: 'TestAssert', color: '#a855f7' },
          { id: 'report', label: 'diffReport : TestReport', portType: 'TestReport', color: '#ec4899' }
        ]
      };
    case 'test_fuzz_explorer':
      return {
        inputs: [
          { id: 'fixture', label: 'fixture', portType: 'TestFixture', accepts: ['TestFixture'], color: '#f59e0b' },
          { id: 'driver', label: 'driver', portType: 'TestDriver', accepts: ['TestDriver'], color: '#6366f1' }
        ],
        outputs: [
          { id: 'scenario', label: 'fuzz : TestScenario', portType: 'TestScenario', color: '#f97316' },
          { id: 'report', label: 'report : TestReport', portType: 'TestReport', color: '#22c55e' }
        ]
      };
    case 'test_workbench_view':
      return {
        inputs: [
          PARENT_IN,
          { id: 'report', label: 'report : TestReport', portType: 'TestReport', accepts: ['TestReport', 'TestScenario'], color: '#22c55e' },
          STYLE_IN
        ],
        outputs: [{ id: 'onRunTests', label: 'onRunTests', portType: 'Event', color: '#10b981' }]
      };
  }
}

export function findPortDef(
  node: GraphNode | null | undefined,
  portId: string,
  dir?: 'in' | 'out'
): PortDefinition | null {
  if (!node) return null;
  const ports = getNodePorts(node);
  if (dir === 'out') return ports.outputs.find((x) => x.id === portId) || null;
  if (dir === 'in') return ports.inputs.find((x) => x.id === portId) || null;
  return ports.outputs.find((x) => x.id === portId) || ports.inputs.find((x) => x.id === portId) || null;
}

export function isPortCompatible(
  outPort: Pick<PortDefinition, 'portType'> | null | undefined,
  inPort: Pick<PortDefinition, 'accepts'> | null | undefined
): boolean {
  if (!outPort || !inPort || !inPort.accepts) return false;
  if (outPort.portType === 'AnyValue') return true;
  if (outPort.portType === 'MathSignal') {
    return inPort.accepts.some((t) => t === 'MathSignal' || t === 'ShaderExpr' || t === 'ShaderUniform' || t === 'Nat' || t === 'Int' || t === 'Display' || t === 'AnyValue');
  }
  if (outPort.portType === 'TemplateBinding') {
    return inPort.accepts.some((t) =>
      t === 'TemplateBinding' ||
      t === 'String' ||
      t === 'Nat' ||
      t === 'Int' ||
      t === 'Bool' ||
      t === 'Display' ||
      t === 'Resource' ||
      t === 'AnyValue'
    );
  }
  return inPort.accepts.includes(outPort.portType);
}
