---
name: escenarios-gherkin
description: Usar para escribir o actualizar escenarios Gherkin en docs/scenarios.feature a partir de los requisitos EARS de .kiro/specs/*/requirements.md.
---

# De requisitos EARS a escenarios Gherkin

## Formato

- Un archivo: `docs/scenarios.feature`, en español (`# language: es`). Los textos de la UI citados entre comillas van en inglés, como se ven en pantalla (`veo el mensaje "Invalid email or password"`).
- Una `Característica:` por feature de `.kiro/specs/`, en el mismo orden.
- Cada `Escenario:` lleva un tag `@<spec>-<requisito>` con lo que cubre: `@03-2.3` (spec `03`, requisito 2.3).
- Usá `Antecedentes:` para el contexto repetido (usuario autenticado, datos previos).
- `Esquema del escenario:` con `Ejemplos:` cuando solo cambian los datos (validaciones de longitud, por ejemplo).

## Traducción EARS → Gherkin

| EARS                                         | Gherkin                                                    |
| -------------------------------------------- | ---------------------------------------------------------- |
| `WHEN <evento> THE SYSTEM SHALL <respuesta>` | `Cuando <evento>` / `Entonces <respuesta>`                 |
| `WHILE <estado> ...`                         | `Dado <estado>`                                            |
| `IF <condición no deseada> THEN ...`         | escenario de error: `Dado` + `Cuando` + `Entonces <error>` |
| `WHERE <opción> ...`                         | escenario solo para esa opción                             |

## Reglas

- Lenguaje de negocio, no de implementación: "el contador de likes es 1", no "la fila existe en la tabla likes".
- Siempre cubrí el caso feliz, al menos un error y, si aplica, la idempotencia ("cuando da like dos veces, el contador sigue en 1").
- Cada escenario tiene que poder mapearse a un test e2e. Nombrá el test igual que el escenario.

## Ejemplo

```gherkin
@03-2.3
Escenario: Dar like dos veces no duplica el contador
  Dado que "ana" publicó un tweet con 0 likes
  Cuando "beto" da like al tweet dos veces
  Entonces el tweet tiene 1 like
  Y la segunda respuesta es exitosa
```
