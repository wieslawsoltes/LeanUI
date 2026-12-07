-- Neovim >= 0.11 native LSP configuration for LeanUI Graph Language (.lui)
vim.filetype.add({ extension = { lui = 'lui' } })

vim.lsp.config('leanui_lsp', {
  cmd = { 'leanui-lsp' }, -- or { 'node', '/path/to/LeanUI/packages/lsp-server/dist/stdio.js' }
  filetypes = { 'lui' },
  root_markers = { 'package.json', '.git', 'lakefile.lean' },
})
vim.lsp.enable('leanui_lsp')
