import LeanUI
import Examples

open LeanUI

def main (args : List String) : IO Unit := do
  let outDir : System.FilePath := match args with
    | dir :: _ => dir
    | []       => "../examples/lean-compiled"
  IO.FS.createDirAll outDir
  let specs : List ReactiveAppSpec := [
    BoundedCounter.reactiveSpec,
    CartCalculator.reactiveSpec,
    ValidatedForm.reactiveSpec,
    TaskManager.reactiveSpec,
    InventoryDashboard.reactiveSpec,
    VerifiedDesignPortal.reactiveSpec
  ]
  for spec in specs do
    let html := CodeGen.emitReactiveHtml spec
    let target := outDir / s!"{spec.title}.html"
    IO.FS.writeFile target html
    IO.println s!"[leanui-codegen] Formally verified & emitted {target}"
