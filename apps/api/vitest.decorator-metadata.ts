import MagicString from 'magic-string';
import type { Plugin } from 'vite';

/**
 * Para la metadata de decoradores (inyección de Nest, DTOs) el transformador emite
 * `typeof X === "undefined" ? Object : X`. La rama `Object` solo existe para imports
 * de solo tipo y ningún test puede recorrerla, así que V8 la contaba como rama sin cubrir
 * en cada clase con decoradores. Este plugin la marca con `v8 ignore next` en el código
 * transformado (conservando el sourcemap); el código fuente no cambia.
 */
const METADATA_GUARD = /typeof (\w+) === "undefined" \? Object : \1/g;

export function ignoreDecoratorMetadataBranches(): Plugin {
  return {
    name: 'ignore-decorator-metadata-branches',
    enforce: 'post',
    transform(code, id) {
      if (!id.includes('/src/') || !code.includes('" ? Object : ')) return null;
      const s = new MagicString(code);
      for (const match of code.matchAll(METADATA_GUARD)) {
        s.appendLeft(match.index, '/* v8 ignore next */ ');
      }
      if (!s.hasChanged()) return null;
      return {
        code: s.toString(),
        map: s.generateMap({ hires: true, source: id }),
      };
    },
  };
}
