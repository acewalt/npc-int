# NIA-01 · cuerpo 3D

La terminal web principal carga automáticamente `unity_Sitting Clap_all_actions.fbx`
desde la raíz del repositorio, mediante una URL relativa compatible con GitHub Pages.
El archivo debe estar publicado en main. **Cambiar modelo** es opcional y
**Restaurar NIA** vuelve al cuerpo predeterminado. Si falta el archivo remoto,
se intenta recuperar una importación local anterior. Three.js 0.180.0 y sus
loaders se obtienen de jsDelivr (requieren Internet en la primera carga).

El FBX suministrado tiene 46 Animation Stacks en el binario, una malla Ch36 y
un esqueleto Mixamo, incluido mixamorig1Head. El visor lista dinámicamente
todos los clips reproducibles que entrega FBXLoader, sin limitar el número a
46 ni depender de nombres específicos para la previsualización. Si alguna
acción no tiene tracks o duración válida, no se presenta como reproducible.

Auto vincula los mensajes reales del NPC y del jugador a estados de
reposo, escucha, habla, saludo, asentimiento, desacuerdo y ánimo. Las
reacciones son heurísticas; no modifican el motor cognitivo. El texto del
NPC sigue disponible en la terminal. El globo sigue el hueso Head mediante
proyección 3D a pantalla; si no hay Head se usa la altura del modelo.
No hay sincronización labial, voz ni sistema de locomoción en esta versión.

Selecciona cualquier clip, pulsa Previsualizar, usa pausa, loop, búsqueda
o la barra de tiempo; Auto vuelve al control conversacional. Los clips que
necesitan contexto físico (caminar, correr, sentarse, morir, etc.) no se
disparan automáticamente por un mensaje. Arrastra para orbitar, usa la rueda
para acercar y pulsa Encuadrar para restaurar la vista.

El propietario solicitó publicar el FBX original en el repo público.
La carga automática está preparada; el binario aún debe transferirse a GitHub
mediante Git, conservando el nombre exacto. El conector de edición textual
no puede transferir el adjunto binario directamente. Si el modelo tiene texturas
externas, estas pueden faltar. La lógica de selección se prueba con
node tests/npc-avatar-policy-smoke.js; la validación visual del FBX se hace
en un navegador con WebGL y el archivo original.
