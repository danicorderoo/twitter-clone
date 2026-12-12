# Requisitos — 05 Seed, responsive y Runbook

## 1. Seed

1. WHEN se ejecuta `pnpm db:seed` THE SYSTEM SHALL dejar la base de desarrollo con al menos 12 usuarios, cada uno con nombre, username, bio y entre 5 y 25 tweets con fechas distribuidas en los últimos 30 días.
2. THE SYSTEM SHALL crear follows y likes cruzados realistas (cada usuario sigue entre 3 y 8 cuentas; cada tweet tiene entre 0 y 10 likes) con todos los contadores consistentes.
3. THE SYSTEM SHALL crear siempre los usuarios demo `demo@twitter.test` / `Demo12345` y `ana@twitter.test` / `Ana12345`, y el usuario demo SHALL ver un timeline con contenido apenas inicia sesión.
4. WHEN el seed se ejecuta más de una vez THE SYSTEM SHALL dejar la base en el mismo estado (borra y recrea; mismos datos gracias a una semilla fija de faker).

## 2. Responsive mobile-first

1. WHILE el ancho es menor a 640 px THE SYSTEM SHALL mostrar navegación inferior fija (Inicio, Buscar, Perfil) y un botón flotante para escribir.
2. WHILE el ancho está entre 640 y 1024 px THE SYSTEM SHALL mostrar una barra lateral angosta con íconos.
3. WHILE el ancho es mayor a 1024 px THE SYSTEM SHALL mostrar barra lateral con íconos y texto, columna central de ancho fijo y columna derecha con la búsqueda.
4. THE SYSTEM SHALL ser usable con teclado y mantener áreas táctiles de al menos 44 px en mobile.

## 3. Runbook y documentación

1. THE SYSTEM SHALL documentar en el README prerrequisitos con versiones exactas, comandos de instalación en orden, seed, ejecución en desarrollo, suite de tests completa, variables de entorno y credenciales de ejemplo.
2. WHEN alguien sigue el Runbook en una máquina limpia con los prerrequisitos THE SYSTEM SHALL quedar funcionando y con contenido sin ningún paso manual adicional.
3. THE SYSTEM SHALL documentar las decisiones técnicas: stack, modelado del timeline y del grafo, autenticación, trade-offs y limitaciones, y uso de herramientas de IA.
