import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

// Class and object methods are allowed, and so are generators, which have no arrow form.
const arrowFunctionsOnly = [
  'error',
  {
    selector:
      ':matches(FunctionDeclaration, :not(MethodDefinition, Property[method=true], Property[kind=/^[gs]et$/]) > FunctionExpression)[generator=false]',
    message: 'Use an arrow function.',
  },
]

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: { 'no-restricted-syntax': arrowFunctionsOnly },
  },
])
