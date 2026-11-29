import LeanUI.ViewModel

/-!
  # LeanUI.CodeGen
  HTML document and full reactive HTML+CSS+JS application emitters driven directly from Lean 4.
-/

namespace LeanUI.CodeGen

def escapeHtml (input : String) : String :=
  input.foldl (fun acc ch =>
    match ch with
    | '&' => acc ++ "&amp;"
    | '<' => acc ++ "&lt;"
    | '>' => acc ++ "&gt;"
    | '"' => acc ++ "&quot;"
    | c   => acc.push c
  ) ""

private def safeContainerTag (tag : String) : String :=
  if tag == "div" || tag == "section" || tag == "form" || tag == "main" || tag == "header" || tag == "footer" || tag == "article" then
    tag
  else
    "div"

private def safeTextTag (tag : String) : String :=
  if tag == "h1" || tag == "h2" || tag == "h3" || tag == "p" || tag == "span" || tag == "code" then
    tag
  else
    "div"

partial def renderVNode {S A : Type} (s : S) : VNode S A → String
  | .container tag layout children =>
    let htmlTag := safeContainerTag tag
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<{htmlTag} class=\"card-box layout-{escapeHtml layout}\">\n{inner}\n</{htmlTag}>"
  | .scroll direction maxHeightPx layout children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    let ov := if direction == "horizontal" then "overflow-x:auto;overflow-y:hidden"
              else if direction == "both" then "overflow:auto"
              else "overflow-y:auto;overflow-x:hidden"
    s!"<div class=\"gen-scroll layout-{escapeHtml layout}\" style=\"max-height:{maxHeightPx}px;{ov}\">\n{inner}\n</div>"
  | .card title subtitle children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<section class=\"card-box layout-col variant-card\"><header><h3>{escapeHtml title}</h3><p>{escapeHtml subtitle}</p></header>\n{inner}\n</section>"
  | .modal title isOpen children =>
    if isOpen s then
      let inner := String.intercalate "\n" (children.map (renderVNode s))
      s!"<dialog open class=\"gen-modal\"><h3>{escapeHtml title}</h3>\n{inner}\n</dialog>"
    else
      ""
  | .accordion summary defaultOpen children =>
    let openAttr := if defaultOpen then " open" else ""
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<details class=\"gen-accordion\"{openAttr}><summary>{escapeHtml summary}</summary>\n{inner}\n</details>"
  | .conditional invert whenCond children =>
    let showIt := if invert then !(whenCond s) else whenCond s
    if showIt then
      String.intercalate "\n" (children.map (renderVNode s))
    else
      ""
  | .tabs labels _ children =>
    let tabBtns := String.intercalate "" (labels.map fun l => s!"<span class=\"tab-pill\">{escapeHtml l}</span>")
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<div class=\"tabs-box\"><div class=\"tabs-bar\">{tabBtns}</div>{inner}</div>"
  | .text tag render =>
    let htmlTag := safeTextTag tag
    let cls := if tag == "badge" then "badge" else s!"txt-{escapeHtml tag}"
    s!"<{htmlTag} class=\"{cls}\">{escapeHtml (render s)}</{htmlTag}>"
  | .stat label unit value =>
    s!"<div class=\"stat-box\"><span class=\"stat-label\">{escapeHtml label}</span><strong class=\"stat-val\">{escapeHtml (value s)}{escapeHtml unit}</strong></div>"
  | .image src alt =>
    s!"<img class=\"gen-image\" src=\"{escapeHtml src}\" alt=\"{escapeHtml alt}\" />"
  | .input kind label value _ =>
    if kind == "checkbox" then
      let checkedAttr := if value s == "true" then " checked" else ""
      s!"<label class=\"check-row\"><input type=\"checkbox\"{checkedAttr} /> <span>{escapeHtml label}</span></label>"
    else
      s!"<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"{escapeHtml kind}\" value=\"{escapeHtml (value s)}\" /></label>"
  | .slider label minVal maxVal value _ =>
    s!"<label class=\"field-row\"><span>{escapeHtml label} ({value s})</span><input type=\"range\" min=\"{minVal}\" max=\"{maxVal}\" value=\"{value s}\" /></label>"
  | .textarea label value _ =>
    s!"<label class=\"field-row\"><span>{escapeHtml label}</span><textarea>{escapeHtml (value s)}</textarea></label>"
  | .select label options value _ =>
    let cur := value s
    let opts := String.intercalate "" (options.map fun o =>
      let sel := if o == cur then " selected" else ""
      s!"<option value=\"{escapeHtml o}\"{sel}>{escapeHtml o}</option>"
    )
    s!"<label class=\"field-row\"><span>{escapeHtml label}</span><select>{opts}</select></label>"
  | .toggle label checked _ =>
    let chk := if checked s then " checked" else ""
    s!"<label class=\"check-row\"><input type=\"checkbox\"{chk} /> <span>{escapeHtml label}</span></label>"
  | .button label disabled _ =>
    let disabledAttr := if disabled s then " disabled" else ""
    s!"<button type=\"button\" class=\"btn\"{disabledAttr}>{escapeHtml label}</button>"
  | .progress label value maxVal =>
    let v := value s
    let m := max 1 (maxVal s)
    s!"<div class=\"progress-row\"><span>{escapeHtml label} ({v}/{m})</span><progress value=\"{v}\" max=\"{m}\"></progress></div>"
  | .alert title variant visible body =>
    if visible s then
      s!"<div class=\"alert-box alert-{escapeHtml variant}\"><strong>{escapeHtml title}</strong><p>{escapeHtml (body s)}</p></div>"
    else
      ""
  | .list ordered emptyText items =>
    let rows := items s
    if rows.isEmpty then
      s!"<p class=\"empty-msg\">{escapeHtml emptyText}</p>"
    else
      let tag := if ordered then "ol" else "ul"
      let lis := String.intercalate "\n" (rows.map fun r => s!"<li>{escapeHtml r}</li>")
      s!"<{tag} class=\"data-list\">\n{lis}\n</{tag}>"
  | .table headers emptyText rows =>
    let data := rows s
    if data.isEmpty then
      s!"<p class=\"empty-msg\">{escapeHtml emptyText}</p>"
    else
      let ths := String.intercalate "" (headers.map fun h => s!"<th>{escapeHtml h}</th>")
      let trs := String.intercalate "\n" (data.map fun r =>
        let tds := String.intercalate "" (r.map fun c => s!"<td>{escapeHtml c}</td>")
        s!"<tr>{tds}</tr>"
      )
      s!"<table class=\"data-table\"><thead><tr>{ths}</tr></thead><tbody>\n{trs}\n</tbody></table>"
  | .navbar brand links =>
    let navLinks := String.intercalate "" (links.map fun l => s!"<a class=\"nav-link\" href=\"#\">{escapeHtml l}</a>")
    s!"<nav class=\"gen-navbar\"><strong>{escapeHtml brand}</strong><div class=\"nav-links\">{navLinks}</div></nav>"
  | .badge label variant =>
    s!"<span class=\"badge badge-{escapeHtml variant}\">{escapeHtml label}</span>"
  | .avatar src initials alt sizePx =>
    if src.isEmpty then
      s!"<span class=\"gen-avatar\" role=\"img\" aria-label=\"{escapeHtml alt}\" style=\"width:{sizePx}px;height:{sizePx}px\">{escapeHtml initials}</span>"
    else
      s!"<img class=\"gen-avatar\" src=\"{escapeHtml src}\" alt=\"{escapeHtml alt}\" width=\"{sizePx}\" height=\"{sizePx}\" />"
  | .divider label orientation =>
    if label.isEmpty then
      s!"<hr class=\"gen-divider orient-{escapeHtml orientation}\" />"
    else
      s!"<div class=\"gen-divider-lbl orient-{escapeHtml orientation}\"><span>{escapeHtml label}</span></div>"
  | .grid cols gapPx children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<div class=\"gen-grid\" style=\"display:grid;grid-template-columns:repeat({cols},minmax(0,1fr));gap:{gapPx}px\">\n{inner}\n</div>"
  | .splitView orientation ratio children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<div class=\"gen-split orient-{escapeHtml orientation}\" data-ratio=\"{ratio}\">\n{inner}\n</div>"
  | .drawer title side isOpen children =>
    if isOpen s then
      let inner := String.intercalate "\n" (children.map (renderVNode s))
      s!"<aside class=\"gen-drawer side-{escapeHtml side}\"><h3>{escapeHtml title}</h3>\n{inner}\n</aside>"
    else ""
  | .navRail brand variant items active children =>
    let cur := active s
    let navs := String.intercalate "" (items.map fun it => s!"<span class=\"nav-item{if it == cur then " active" else ""}\">{escapeHtml it}</span>")
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<div class=\"gen-nav-rail variant-{escapeHtml variant}\"><nav><strong>{escapeHtml brand}</strong>{navs}</nav><div class=\"nav-main\">\n{inner}\n</div></div>"
  | .commandBar title items children =>
    let cmds := String.intercalate "" (items.map fun it => s!"<button type=\"button\">{escapeHtml it}</button>")
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<header class=\"gen-cmd-bar\"><strong>{escapeHtml title}</strong><div>{cmds}</div>{inner}</header>"
  | .dockLayout title l r b children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<section class=\"gen-dock-layout\" data-title=\"{escapeHtml title}\" data-zones=\"{l},{r},{b}\">\n{inner}\n</section>"
  | .dockPane title zone isOpen children =>
    if isOpen s then
      let inner := String.intercalate "\n" (children.map (renderVNode s))
      s!"<section class=\"gen-dock-pane zone-{escapeHtml zone}\"><header>{escapeHtml title}</header>\n{inner}\n</section>"
    else ""
  | .tabView variant pos labels active children =>
    let cur := active s
    let btns := String.intercalate "" (labels.enum.map fun (idx, lbl) => s!"<button type=\"button\" class=\"tab-btn{if idx == cur then " active" else ""}\">{escapeHtml lbl}</button>")
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<section class=\"gen-tab-view variant-{escapeHtml variant} pos-{escapeHtml pos}\"><div role=\"tablist\">{btns}</div>\n{inner}\n</section>"
  | .tabPage title _ children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<div role=\"tabpanel\" data-title=\"{escapeHtml title}\">\n{inner}\n</div>"
  | .chart chartType title _ =>
    s!"<figure class=\"gen-chart chart-{escapeHtml chartType}\"><figcaption>{escapeHtml title}</figcaption></figure>"
  | .stepper steps active =>
    let cur := active s
    let items := String.intercalate "" (steps.map fun st => s!"<span class=\"step-item\">{escapeHtml st}</span>")
    s!"<div class=\"gen-stepper\" data-active=\"{cur}\">{items}</div>"
  | .breadcrumb items sep =>
    let body := String.intercalate s!" <span>{escapeHtml sep}</span> " (items.map escapeHtml)
    s!"<nav class=\"gen-breadcrumb\">{body}</nav>"
  | .chipGroup label opts value _ =>
    let cur := value s
    let chips := String.intercalate "" (opts.map fun o => s!"<span class=\"chip{if o == cur then " active" else ""}\">{escapeHtml o}</span>")
    s!"<div class=\"gen-chips\"><span>{escapeHtml label}</span>{chips}</div>"
  | .datePicker label mode value _ =>
    s!"<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"{escapeHtml mode}\" value=\"{escapeHtml (value s)}\" /></label>"
  | .colorPicker label value _ =>
    s!"<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"color\" value=\"{escapeHtml (value s)}\" /></label>"
  | .rating label maxStars value _ =>
    s!"<div class=\"gen-rating\"><span>{escapeHtml label}: {value s}/{maxStars}</span></div>"
  | .codeBlock title lang code =>
    s!"<div class=\"gen-code-block\"><div>{escapeHtml title} ({escapeHtml lang})</div><pre><code>{escapeHtml (code s)}</code></pre></div>"
  | .treeView title labels =>
    let lis := String.intercalate "" (labels.map fun l => s!"<li>{escapeHtml l}</li>")
    s!"<div class=\"gen-tree\"><strong>{escapeHtml title}</strong><ul>{lis}</ul></div>"
  | .templatedControl tpl aria _ _ children =>
    let inner := String.intercalate "\n" (children.map (renderVNode s))
    s!"<div class=\"gen-templated\" data-template=\"{escapeHtml tpl}\" aria-label=\"{escapeHtml aria}\">\n{inner}\n</div>"
  | .subprogram name =>
    s!"<section class=\"subprogram-box\" data-subprogram=\"{escapeHtml name}\">Sub-Program: {escapeHtml name}</section>"

def emitHtmlDocument {S A : Type} (title : String) (s : S) (root : VNode S A) : String :=
  let body := renderVNode s root
  String.intercalate "\n" [
    "<!DOCTYPE html>",
    "<html lang=\"en\">",
    "<head>",
    "  <meta charset=\"UTF-8\" />",
    "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />",
    s!"  <title>{escapeHtml title} — Generated by LeanUI (Lean 4)</title>",
    "</head>",
    "<body>",
    "  <div class=\"app-root\">",
    body,
    "  </div>",
    "</body>",
    "</html>"
  ]

/-! ## Full Reactive HTML + CSS + JS Emitter (Lean-Driven CodeGen) -/

private def indentStr (n : Nat) : String :=
  String.mk (List.replicate n ' ')

private def coerceJs (exprJs : String) : LeanType → String
  | .nat    => s!"Math.max(0, Math.floor(Number({exprJs}) || 0))"
  | .int    => s!"Math.trunc(Number({exprJs}) || 0)"
  | .bool   => s!"Boolean({exprJs})"
  | .string => s!"String({exprJs})"
  | .list   => s!"(Array.isArray({exprJs}) ? {exprJs} : [])"

partial def renderReactiveMarkup (indent : Nat) : ReactiveVNode → String
  | .container tag layout styleVariant children =>
    let pad := indentStr indent
    let htmlTag := safeContainerTag tag
    let cls := s!"card-box layout-{escapeHtml layout} variant-{escapeHtml styleVariant}"
    let formAttr := if htmlTag == "form" then " onsubmit=\"event.preventDefault()\"" else ""
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<{htmlTag} class=\"{cls}\"{formAttr}>\n{inner}\n{pad}</{htmlTag}>"
  | .scroll direction maxHeightPx layout children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let ov := if direction == "horizontal" then "overflow-x:auto;overflow-y:hidden"
              else if direction == "both" then "overflow:auto"
              else "overflow-y:auto;overflow-x:hidden"
    s!"{pad}<div class=\"gen-scroll layout-{escapeHtml layout}\" style=\"max-height:{maxHeightPx}px;{ov}\">\n{inner}\n{pad}</div>"
  | .card title subtitle footerText children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<section class=\"card-box layout-col variant-card\"><header><h3>{escapeHtml title}</h3><p>{escapeHtml subtitle}</p></header>\n{inner}\n{pad}<footer>{escapeHtml footerText}</footer></section>"
  | .modal title openKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let openAttr := match openKey with | some k => s!" data-bind-visible=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<div class=\"gen-modal\"{openAttr}><h3>{escapeHtml title}</h3>\n{inner}\n{pad}</div>"
  | .accordion summary defaultOpen children =>
    let pad := indentStr indent
    let openAttr := if defaultOpen then " open" else ""
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<details class=\"gen-accordion\"{openAttr}><summary>{escapeHtml summary}</summary>\n{inner}\n{pad}</details>"
  | .conditional invert whenKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let condAttr := match whenKey with
      | some k => s!" data-bind-visible=\"{escapeHtml k}\" data-invert=\"{if invert then "true" else "false"}\""
      | none   => ""
    s!"{pad}<div class=\"cond-box\"{condAttr}>\n{inner}\n{pad}</div>"
  | .tabs labels _ children =>
    let pad := indentStr indent
    let btns := String.intercalate "" (labels.map fun l => s!"<span class=\"tab-pill\">{escapeHtml l}</span>")
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<div class=\"tabs-box\"><div class=\"tabs-bar\">{btns}</div>\n{inner}\n{pad}</div>"
  | .text tag staticText prefixText suffixText bindKey =>
    let pad := indentStr indent
    let htmlTag := safeTextTag tag
    let cls := if tag == "badge" then "badge" else s!"txt-{escapeHtml tag}"
    match bindKey with
    | some k =>
      s!"{pad}<{htmlTag} class=\"{cls}\" data-bind-text=\"{escapeHtml k}\" data-prefix=\"{escapeHtml prefixText}\" data-suffix=\"{escapeHtml suffixText}\"></{htmlTag}>"
    | none =>
      s!"{pad}<{htmlTag} class=\"{cls}\">{escapeHtml staticText}</{htmlTag}>"
  | .stat label unit staticValue bindKey =>
    let pad := indentStr indent
    let bindAttr := match bindKey with | some k => s!" data-bind-text=\"{escapeHtml k}\" data-suffix=\"{escapeHtml unit}\"" | none => ""
    s!"{pad}<div class=\"stat-box\"><span>{escapeHtml label}</span><strong{bindAttr}>{escapeHtml staticValue}{escapeHtml unit}</strong></div>"
  | .image src alt =>
    let pad := indentStr indent
    s!"{pad}<img class=\"gen-image\" src=\"{escapeHtml src}\" alt=\"{escapeHtml alt}\" />"
  | .input kind label placeholder bindState bindType =>
    let pad := indentStr indent
    let bindAttr := match bindState with
      | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"{bindType.toJsName}\""
      | none   => ""
    if kind == "checkbox" then
      s!"{pad}<label class=\"check-row\"><input type=\"checkbox\"{bindAttr} /> <span>{escapeHtml label}</span></label>"
    else
      s!"{pad}<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"{escapeHtml kind}\" placeholder=\"{escapeHtml placeholder}\"{bindAttr} /></label>"
  | .slider label minVal maxVal stepVal _ bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with
      | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"Nat\""
      | none   => ""
    s!"{pad}<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"range\" min=\"{minVal}\" max=\"{maxVal}\" step=\"{stepVal}\"{bindAttr} /></label>"
  | .textarea label placeholder rows bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with
      | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"String\""
      | none   => ""
    s!"{pad}<label class=\"field-row\"><span>{escapeHtml label}</span><textarea rows=\"{rows}\" placeholder=\"{escapeHtml placeholder}\"{bindAttr}></textarea></label>"
  | .select label options bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with
      | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"String\""
      | none   => ""
    let opts := String.intercalate "" (options.map fun o => s!"<option value=\"{escapeHtml o}\">{escapeHtml o}</option>")
    s!"{pad}<label class=\"field-row\"><span>{escapeHtml label}</span><select{bindAttr}>{opts}</select></label>"
  | .toggle label bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with
      | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"Bool\""
      | none   => ""
    s!"{pad}<label class=\"check-row\"><input type=\"checkbox\"{bindAttr} /> <span>{escapeHtml label}</span></label>"
  | .button label variant disabledKey actionName =>
    let pad := indentStr indent
    let disAttr := match disabledKey with
      | some k => s!" data-bind-disabled=\"{escapeHtml k}\""
      | none   => ""
    let actAttr := match actionName with
      | some a => s!" data-action=\"{escapeHtml a}\""
      | none   => ""
    s!"{pad}<button type=\"button\" class=\"btn btn-{escapeHtml variant}\"{disAttr}{actAttr}>{escapeHtml label}</button>"
  | .progress label maxStatic valueKey maxKey =>
    let pad := indentStr indent
    let valAttr := match valueKey with | some k => s!" data-bind-progress=\"{escapeHtml k}\"" | none => ""
    let maxAttr := match maxKey with | some k => s!" data-bind-max=\"{escapeHtml k}\"" | none => s!" data-static-max=\"{maxStatic}\""
    s!"{pad}<div class=\"progress-row\"><span>{escapeHtml label}</span><progress value=\"0\" max=\"{maxStatic}\"{valAttr}{maxAttr}></progress></div>"
  | .alert title staticText variant visibleKey =>
    let pad := indentStr indent
    let visAttr := match visibleKey with | some k => s!" data-bind-visible=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<div class=\"alert-box alert-{escapeHtml variant}\"{visAttr}><strong>{escapeHtml title}</strong><p>{escapeHtml staticText}</p></div>"
  | .list ordered itemTemplate emptyText itemsKey =>
    let pad := indentStr indent
    let keyAttr := match itemsKey with | some k => s!" data-bind-list=\"{escapeHtml k}\"" | none => ""
    let tag := if ordered then "ol" else "ul"
    s!"{pad}<{tag} class=\"data-list\"{keyAttr} data-template=\"{escapeHtml itemTemplate}\" data-empty=\"{escapeHtml emptyText}\"></{tag}>"
  | .table headers keys emptyText rowsKey =>
    let pad := indentStr indent
    let keyAttr := match rowsKey with | some k => s!" data-bind-table=\"{escapeHtml k}\"" | none => ""
    let ths := String.intercalate "" (headers.map fun h => s!"<th>{escapeHtml h}</th>")
    let keysCsv := String.intercalate "," keys
    s!"{pad}<table class=\"data-table\"{keyAttr} data-cols=\"{escapeHtml keysCsv}\" data-empty=\"{escapeHtml emptyText}\"><thead><tr>{ths}</tr></thead><tbody></tbody></table>"
  | .navbar brand links =>
    let pad := indentStr indent
    let navLinks := String.intercalate "" (links.map fun l => s!"<a class=\"nav-link\" href=\"#\">{escapeHtml l}</a>")
    s!"{pad}<nav class=\"gen-navbar\"><strong>{escapeHtml brand}</strong><div class=\"nav-links\">{navLinks}</div></nav>"
  | .badge label variant bindKey =>
    let pad := indentStr indent
    let bindAttr := match bindKey with | some k => s!" data-bind-text=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<span class=\"badge badge-{escapeHtml variant}\"{bindAttr}>{escapeHtml label}</span>"
  | .avatar src initials alt sizePx =>
    let pad := indentStr indent
    if src.isEmpty then
      s!"{pad}<span class=\"gen-avatar\" role=\"img\" aria-label=\"{escapeHtml alt}\" style=\"width:{sizePx}px;height:{sizePx}px\">{escapeHtml initials}</span>"
    else
      s!"{pad}<img class=\"gen-avatar\" src=\"{escapeHtml src}\" alt=\"{escapeHtml alt}\" width=\"{sizePx}\" height=\"{sizePx}\" />"
  | .divider label orientation =>
    let pad := indentStr indent
    if label.isEmpty then
      s!"{pad}<hr class=\"gen-divider orient-{escapeHtml orientation}\" />"
    else
      s!"{pad}<div class=\"gen-divider-lbl orient-{escapeHtml orientation}\"><span>{escapeHtml label}</span></div>"
  | .subprogram name =>
    let pad := indentStr indent
    s!"{pad}<section class=\"subprogram-box\">Sub-Program: {escapeHtml name}</section>"
  | .grid cols gapPx children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<div class=\"gen-grid\" style=\"display:grid;grid-template-columns:repeat({cols},minmax(0,1fr));gap:{gapPx}px\">\n{inner}\n{pad}</div>"
  | .splitView orientation ratio children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<div class=\"gen-split orient-{escapeHtml orientation}\" data-ratio=\"{ratio}\">\n{inner}\n{pad}</div>"
  | .drawer title side openKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let visAttr := match openKey with | some k => s!" data-bind-visible=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<aside class=\"gen-drawer side-{escapeHtml side}\"{visAttr}><h3>{escapeHtml title}</h3>\n{inner}\n{pad}</aside>"
  | .navRail brand variant items activeKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let actAttr := match activeKey with | some k => s!" data-bind-nav=\"{escapeHtml k}\"" | none => ""
    let navs := String.intercalate "" (items.map fun it => s!"<button type=\"button\" class=\"nav-item\">{escapeHtml it}</button>")
    s!"{pad}<div class=\"gen-nav-rail variant-{escapeHtml variant}\"{actAttr}><nav><strong>{escapeHtml brand}</strong>{navs}</nav><div>\n{inner}\n{pad}</div></div>"
  | .commandBar title items queryKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let qAttr := match queryKey with | some k => s!" data-bind-query=\"{escapeHtml k}\"" | none => ""
    let cmds := String.intercalate "" (items.map fun it => s!"<button type=\"button\">{escapeHtml it}</button>")
    s!"{pad}<header class=\"gen-cmd-bar\"{qAttr}><strong>{escapeHtml title}</strong><div>{cmds}</div>{inner}</header>"
  | .dockLayout title l r b children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<section class=\"gen-dock-layout\" data-title=\"{escapeHtml title}\" data-zones=\"{l},{r},{b}\">\n{inner}\n{pad}</section>"
  | .dockPane title zone openKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let visAttr := match openKey with | some k => s!" data-bind-visible=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<section class=\"gen-dock-pane zone-{escapeHtml zone}\"{visAttr}><header>{escapeHtml title}</header>\n{inner}\n{pad}</section>"
  | .tabView variant pos labels activeKey children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    let actAttr := match activeKey with | some k => s!" data-bind-tabs=\"{escapeHtml k}\"" | none => ""
    let btns := String.intercalate "" (labels.map fun lbl => s!"<button type=\"button\" class=\"tab-btn\">{escapeHtml lbl}</button>")
    s!"{pad}<section class=\"gen-tab-view variant-{escapeHtml variant} pos-{escapeHtml pos}\"{actAttr}><div role=\"tablist\">{btns}</div>\n{inner}\n{pad}</section>"
  | .tabPage title _ children =>
    let pad := indentStr indent
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<div role=\"tabpanel\" data-title=\"{escapeHtml title}\">\n{inner}\n{pad}</div>"
  | .chart chartType title rowsKey =>
    let pad := indentStr indent
    let keyAttr := match rowsKey with | some k => s!" data-bind-chart=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<figure class=\"gen-chart chart-{escapeHtml chartType}\"{keyAttr}><figcaption>{escapeHtml title}</figcaption><div class=\"chart-bars\"></div></figure>"
  | .stepper steps activeKey =>
    let pad := indentStr indent
    let actAttr := match activeKey with | some k => s!" data-bind-stepper=\"{escapeHtml k}\"" | none => ""
    let items := String.intercalate "" (steps.enum.map fun (idx, st) => s!"<span class=\"step-item\" data-step-idx=\"{idx}\">{idx + 1}. {escapeHtml st}</span>")
    s!"{pad}<div class=\"gen-stepper\"{actAttr}>{items}</div>"
  | .breadcrumb items sep =>
    let pad := indentStr indent
    let body := String.intercalate s!" <span>{escapeHtml sep}</span> " (items.map escapeHtml)
    s!"{pad}<nav class=\"gen-breadcrumb\">{body}</nav>"
  | .chipGroup label opts bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with | some k => s!" data-bind-chips=\"{escapeHtml k}\"" | none => ""
    let chips := String.intercalate "" (opts.map fun o => s!"<button type=\"button\" class=\"chip\" data-chip-val=\"{escapeHtml o}\">{escapeHtml o}</button>")
    s!"{pad}<div class=\"gen-chips\"{bindAttr}><span>{escapeHtml label}</span>{chips}</div>"
  | .datePicker label mode bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"String\"" | none => ""
    s!"{pad}<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"{escapeHtml mode}\"{bindAttr} /></label>"
  | .colorPicker label bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with | some k => s!" data-bind-input=\"{escapeHtml k}\" data-lean-type=\"String\"" | none => ""
    s!"{pad}<label class=\"field-row\"><span>{escapeHtml label}</span><input type=\"color\"{bindAttr} /></label>"
  | .rating label maxStars bindState =>
    let pad := indentStr indent
    let bindAttr := match bindState with | some k => s!" data-bind-rating=\"{escapeHtml k}\"" | none => ""
    let stars := String.intercalate "" ((List.range maxStars).map fun i => s!"<button type=\"button\" class=\"star-btn\" data-star=\"{i + 1}\">★</button>")
    s!"{pad}<div class=\"gen-rating\"{bindAttr} data-max-stars=\"{maxStars}\"><span>{escapeHtml label}</span><div class=\"stars-row\">{stars}</div></div>"
  | .codeBlock title lang staticCode bindKey =>
    let pad := indentStr indent
    let bindAttr := match bindKey with | some k => s!" data-bind-text=\"{escapeHtml k}\"" | none => ""
    s!"{pad}<div class=\"gen-code-block\"><div class=\"code-head\">{escapeHtml title} ({escapeHtml lang})</div><pre><code{bindAttr}>{escapeHtml staticCode}</code></pre></div>"
  | .treeView title labels =>
    let pad := indentStr indent
    let lis := String.intercalate "" (labels.map fun l => s!"<li>{escapeHtml l}</li>")
    s!"{pad}<div class=\"gen-tree\"><strong>{escapeHtml title}</strong><ul>{lis}</ul></div>"
  | .templatedControl tpl aria actionName children =>
    let pad := indentStr indent
    let actAttr := match actionName with | some a => s!" data-action=\"{escapeHtml a}\"" | none => ""
    let inner := String.intercalate "\n" (children.map (renderReactiveMarkup (indent + 2)))
    s!"{pad}<div class=\"gen-templated\" data-template=\"{escapeHtml tpl}\" aria-label=\"{escapeHtml aria}\"{actAttr}>\n{inner}\n{pad}</div>"

def emitReactiveHtml (spec : ReactiveAppSpec) : String :=
  let markup := String.intercalate "\n" (spec.roots.map (renderReactiveMarkup 4))
  let initEntries := String.intercalate ",\n" (spec.states.map fun st =>
    s!"      {st.name}: {st.initExpr.toJs}"
  )
  let computedLines :=
    if spec.computeds.isEmpty then
      "      // No computed properties"
    else
      String.intercalate "\n" (spec.computeds.map fun c =>
        s!"      env.{c.name} = {coerceJs c.expr.toJs c.leanType};"
      )
  let actionLines :=
    if spec.actions.isEmpty then
      "      default: break;"
    else
      String.intercalate "\n" (spec.actions.map fun act =>
        let assigns := String.intercalate "\n" (act.assignments.map fun a =>
          s!"        state.{a.field} = {coerceJs a.rhs.toJs a.leanType};"
        )
        let body := if assigns.isEmpty then "        break;" else s!"{assigns}\n        break;"
        s!"      case {escapeJsString act.name}:\n{body}"
      )
  let invLines := String.intercalate ",\n" (spec.invariants.map fun inv =>
    s!"      \{ name: {escapeJsString inv.name}, holds: Boolean({inv.expr.toJs}) }"
  )
  String.intercalate "\n" [
    "<!DOCTYPE html>",
    "<html lang=\"en\">",
    "<head>",
    "  <meta charset=\"UTF-8\" />",
    "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />",
    s!"  <title>{escapeHtml spec.title} — Compiled by LeanUI (Lean 4)</title>",
    "  <style>",
    "    * { box-sizing: border-box; margin: 0; padding: 0; }",
    "    body { min-height: 100vh; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #0f172a; display: flex; align-items: center; justify-content: center; padding: 24px; }",
    "    .app-root { width: 100%; max-width: 560px; display: flex; flex-direction: column; gap: 16px; }",
    "    .card-box { display: flex; gap: 12px; width: 100%; }",
    "    .layout-col { flex-direction: column; }",
    "    .layout-row { flex-direction: row; flex-wrap: wrap; align-items: center; }",
    "    .variant-card { background: #ffffff; border-radius: 14px; padding: 22px; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35); }",
    "    .txt-h1 { font-size: 22px; font-weight: 700; }",
    "    .txt-h2 { font-size: 18px; font-weight: 700; }",
    "    .txt-h3 { font-size: 15px; font-weight: 600; color: #334155; }",
    "    .txt-p  { font-size: 14px; color: #334155; }",
    "    .badge { display: inline-flex; width: fit-content; padding: 5px 12px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-family: ui-monospace, monospace; font-size: 13px; font-weight: 600; }",
    "    .field-row { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; font-weight: 600; color: #475569; }",
    "    .field-row input, .field-row select, .field-row textarea { padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; background: #fff; }",
    "    .check-row { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: #334155; cursor: pointer; }",
    "    .btn { padding: 10px 14px; border-radius: 8px; font-size: 13.5px; font-weight: 600; cursor: pointer; border: 1px solid transparent; }",
    "    .btn-primary { background: #2563eb; color: #fff; }",
    "    .btn-secondary { background: #f1f5f9; color: #1e293b; border-color: #cbd5e1; }",
    "    .btn-danger { background: #e11d48; color: #fff; }",
    "    .btn:disabled { opacity: 0.45; cursor: not-allowed; }",
    "    .alert-box { padding: 10px 12px; border-radius: 8px; font-size: 13px; border: 1px solid #bfdbfe; background: #eff6ff; color: #1e3a8a; }",
    "    .alert-warning { border-color: #fde68a; background: #fffbeb; color: #92400e; }",
    "    .data-list { list-style-position: inside; display: flex; flex-direction: column; gap: 6px; }",
    "    .data-table { width: 100%; border-collapse: collapse; font-size: 13px; }",
    "    .data-table th, .data-table td { text-align: left; padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }",
    "    .inv-bar { background: #1e293b; color: #a7f3d0; border: 1px solid #334155; border-radius: 10px; padding: 10px 14px; font-family: ui-monospace, monospace; font-size: 11.5px; }",
    "    .inv-bar.violated { background: rgba(244, 63, 94, 0.16); color: #fecdd3; border-color: rgba(244, 63, 94, 0.55); }",
    "    .gen-grid { width: 100%; } @media (max-width: 540px) { .gen-grid { grid-template-columns: 1fr !important; } }",
    "    .gen-stepper { display: flex; gap: 6px; flex-wrap: wrap; } .step-item { padding: 4px 10px; border-radius: 999px; background: #f1f5f9; font-size: 12px; } .step-item.active { background: #2563eb; color: #fff; font-weight: 600; }",
    "    .gen-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .chip { padding: 4px 10px; border-radius: 999px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; font-size: 12px; } .chip.active { background: #2563eb; color: #fff; border-color: #2563eb; }",
    "    .gen-rating { display: flex; align-items: center; gap: 8px; } .star-btn { background: none; border: none; font-size: 18px; color: #cbd5e1; cursor: pointer; } .star-btn.filled { color: #f59e0b; }",
    "    .gen-chart { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; } .chart-bars { display: flex; align-items: flex-end; gap: 6px; height: 72px; margin-top: 8px; }",
    "    .gen-code-block { border: 1px solid #334155; border-radius: 8px; background: #0f172a; color: #e2e8f0; overflow: hidden; } .gen-code-block .code-head { padding: 6px 10px; background: #1e293b; font-size: 11px; } .gen-code-block pre { padding: 10px; font-size: 12px; overflow-x: auto; }",
    "    .gen-templated { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }",
    "  </style>",
    "</head>",
    "<body>",
    "  <div class=\"app-root\">",
    markup,
    "    <div class=\"inv-bar\" id=\"invariantStatus\">Checking Lean 4 invariants...</div>",
    "  </div>",
    "  <script>",
    s!"    // Compiled directly by LeanUI (Lean 4 CodeGen) — {escapeHtml spec.title}",
    "    const state = {",
    initEntries,
    "    };",
    "    function __leanDiv(a, b) { const d = Number(b); return d === 0 ? 0 : Math.trunc(Number(a) / d); }",
    "    function __leanMod(a, b) { const d = Number(b); return d === 0 ? 0 : Number(a) % d; }",
    "    function __leanClamp(v, lo, hi) { return Math.min(Number(hi), Math.max(Number(lo), Number(v))); }",
    "    function deriveEnv() {",
    "      const env = { ...state };",
    computedLines,
    "      return env;",
    "    }",
    "    function checkInvariants(env) {",
    "      return [",
    invLines,
    "      ];",
    "    }",
    "    function dispatch(actionName) {",
    "      const env = deriveEnv();",
    "      switch (actionName) {",
    actionLines,
    "      }",
    "      render();",
    "    }",
    "    function render() {",
    "      const env = deriveEnv();",
    "      document.querySelectorAll('[data-bind-text]').forEach(el => {",
    "        const key = el.getAttribute('data-bind-text');",
    "        el.textContent = (el.getAttribute('data-prefix') || '') + String(env[key] ?? '') + (el.getAttribute('data-suffix') || '');",
    "      });",
    "      document.querySelectorAll('[data-bind-disabled]').forEach(el => {",
    "        el.disabled = Boolean(env[el.getAttribute('data-bind-disabled')]);",
    "      });",
    "      document.querySelectorAll('[data-bind-visible]').forEach(el => {",
    "        const raw = Boolean(env[el.getAttribute('data-bind-visible')]);",
    "        const show = el.getAttribute('data-invert') === 'true' ? !raw : raw;",
    "        el.style.display = show ? '' : 'none';",
    "      });",
    "      document.querySelectorAll('[data-bind-progress]').forEach(el => {",
    "        const vk = el.getAttribute('data-bind-progress');",
    "        const mk = el.getAttribute('data-bind-max');",
    "        el.max = Math.max(1, Number(mk ? env[mk] : el.getAttribute('data-static-max')) || 100);",
    "        el.value = Math.max(0, Number(env[vk]) || 0);",
    "      });",
    "      document.querySelectorAll('[data-bind-list]').forEach(el => {",
    "        const rows = Array.isArray(env[el.getAttribute('data-bind-list')]) ? env[el.getAttribute('data-bind-list')] : [];",
    "        const tpl = el.getAttribute('data-template') || '{title}';",
    "        el.innerHTML = '';",
    "        if (!rows.length) { const li = document.createElement('li'); li.textContent = el.getAttribute('data-empty') || 'Empty'; el.appendChild(li); return; }",
    "        rows.forEach(r => { const li = document.createElement('li'); li.textContent = tpl.replace(/\\{(\\w+)\\}/g, (_, k) => String(r[k] ?? '')); el.appendChild(li); });",
    "      });",
    "      document.querySelectorAll('[data-bind-table]').forEach(el => {",
    "        const rows = Array.isArray(env[el.getAttribute('data-bind-table')]) ? env[el.getAttribute('data-bind-table')] : [];",
    "        const cols = (el.getAttribute('data-cols') || '').split(',').filter(Boolean);",
    "        const tbody = el.querySelector('tbody'); if (!tbody) return; tbody.innerHTML = '';",
    "        rows.forEach(r => { const tr = document.createElement('tr'); cols.forEach(c => { const td = document.createElement('td'); td.textContent = String(r[c] ?? ''); tr.appendChild(td); }); tbody.appendChild(tr); });",
    "      });",
    "      document.querySelectorAll('[data-bind-input]').forEach(el => {",
    "        const key = el.getAttribute('data-bind-input');",
    "        if (el.type === 'checkbox') el.checked = Boolean(state[key]);",
    "        else if (document.activeElement !== el) el.value = String(state[key] ?? '');",
    "      });",
    "      document.querySelectorAll('[data-bind-stepper]').forEach(el => {",
    "        const cur = Number(env[el.getAttribute('data-bind-stepper')]) || 0;",
    "        el.querySelectorAll('[data-step-idx]').forEach(it => it.classList.toggle('active', Number(it.getAttribute('data-step-idx')) <= cur));",
    "      });",
    "      document.querySelectorAll('[data-bind-chips]').forEach(el => {",
    "        const cur = String(state[el.getAttribute('data-bind-chips')] ?? '');",
    "        el.querySelectorAll('[data-chip-val]').forEach(b => b.classList.toggle('active', b.getAttribute('data-chip-val') === cur));",
    "      });",
    "      document.querySelectorAll('[data-bind-rating]').forEach(el => {",
    "        const cur = Number(state[el.getAttribute('data-bind-rating')]) || 0;",
    "        el.querySelectorAll('[data-star]').forEach(b => b.classList.toggle('filled', Number(b.getAttribute('data-star')) <= cur));",
    "      });",
    "      document.querySelectorAll('[data-bind-chart]').forEach(el => {",
    "        const rows = Array.isArray(env[el.getAttribute('data-bind-chart')]) ? env[el.getAttribute('data-bind-chart')] : [];",
    "        const bars = el.querySelector('.chart-bars'); if (!bars) return; bars.innerHTML = '';",
    "        const maxV = Math.max(1, ...rows.map(r => Number(r.value ?? r.score ?? r.amount ?? 1) || 0));",
    "        rows.slice(0, 8).forEach(r => { const v = Math.max(0, Number(r.value ?? r.score ?? r.amount ?? 0) || 0); const d = document.createElement('div'); d.style.cssText = 'flex:1;background:#2563eb;border-radius:4px 4px 0 0;height:' + Math.max(8, Math.round((v / maxV) * 100)) + '%'; bars.appendChild(d); });",
    "      });",
    "      const invs = checkInvariants(env);",
    "      const statusEl = document.getElementById('invariantStatus');",
    "      if (statusEl) {",
    "        const allHold = invs.every(i => i.holds);",
    "        statusEl.className = allHold ? 'inv-bar' : 'inv-bar violated';",
    "        statusEl.textContent = invs.length ? invs.map(i => (i.holds ? '✓ ' : '✗ ') + i.name).join('  |  ') : '✓ Specification active';",
    "      }",
    "    }",
    "    document.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', () => dispatch(btn.getAttribute('data-action'))));",
    "    document.querySelectorAll('[data-bind-input]').forEach(inp => {",
    "      const key = inp.getAttribute('data-bind-input');",
    "      const leanType = inp.getAttribute('data-lean-type');",
    "      const handler = () => {",
    "        if (inp.type === 'checkbox') state[key] = inp.checked;",
    "        else if (leanType === 'Nat') state[key] = Math.max(0, Math.floor(Number(inp.value) || 0));",
    "        else if (leanType === 'Int') state[key] = Math.trunc(Number(inp.value) || 0);",
    "        else state[key] = inp.value;",
    "        render();",
    "      };",
    "      inp.addEventListener(inp.type === 'checkbox' || inp.tagName === 'SELECT' ? 'change' : 'input', handler);",
    "    });",
    "    document.querySelectorAll('[data-bind-chips]').forEach(box => {",
    "      const key = box.getAttribute('data-bind-chips');",
    "      box.querySelectorAll('[data-chip-val]').forEach(btn => btn.addEventListener('click', () => { state[key] = btn.getAttribute('data-chip-val'); render(); }));",
    "    });",
    "    document.querySelectorAll('[data-bind-rating]').forEach(box => {",
    "      const key = box.getAttribute('data-bind-rating');",
    "      box.querySelectorAll('[data-star]').forEach(btn => btn.addEventListener('click', () => { state[key] = Number(btn.getAttribute('data-star')) || 0; render(); }));",
    "    });",
    "    render();",
    "  </script>",
    "</body>",
    "</html>",
    ""
  ]

end LeanUI.CodeGen
