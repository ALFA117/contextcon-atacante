# Guía de patrones de robo de cuenta (Mou Memory)

Esta guía la consulta el Investigador para explicar sus decisiones. Cada patrón dice qué señales lo forman, por qué es peligroso y qué acción se toma.

## Relleno de credenciales (credential stuffing)
- **Señales:** una misma IP falla el inicio de sesión en 5 o más cuentas distintas en menos de 10 minutos (`ip_bruteforce`). Si después esa IP entra a alguna cuenta, se marca `ip_known_bad`.
- **Por qué es peligroso:** el atacante usa contraseñas filtradas de otros sitios. Basta con que una coincida.
- **Acción:** bloquear la IP. Si logra entrar, congelar la cuenta antes del primer retiro.

## Viaje imposible (impossible travel)
- **Señales:** dos inicios de sesión de la misma cuenta en ciudades a más de 500 km, con una velocidad mayor a 900 km/h (`impossible_travel`), casi siempre con un aparato nuevo y desde el extranjero.
- **Por qué es peligroso:** indica que otra persona tiene la contraseña.
- **No es fraude:** un viaje real en avión deja un hueco de horas sin actividad; la velocidad resultante es posible.
- **Acción:** congelar la cuenta y pedir verificación.

## Granja de dispositivos (device farm)
- **Señales:** un mismo aparato aparece como nuevo (`new_device`) en 3 o más cuentas distintas, aunque cada acceso venga de una IP residencial distinta y de la ciudad de la víctima.
- **Por qué es peligroso:** cada acceso por separado se ve normal. Solo se descubre recordando que el aparato ya entró a otras cuentas horas antes.
- **No es fraude:** una tableta de la casa que usan varios de la familia. Todas las entradas llegan desde la misma IP, que cada cuenta ya usaba antes con su propio aparato. En ese caso, y con 5 cuentas o menos en el aparato, el patrón suma 2 y no 3: se avisa a un analista en vez de congelar. Con más cuentas, o si la tableta aparece después desde otra IP, se trata como granja y suma 3.
- **Acción:** marcar el aparato y congelar toda cuenta a la que entre; si es una posible tableta familiar, avisar a un analista.

## Robo de cuenta por phishing (account takeover)
- **Señales:** acceso a la primera con un aparato nuevo (`new_device`), seguido de cambios de MFA, correo o contraseña (`account_change`, `change_burst`) y un retiro poco después (`payout_after_change`).
- **Por qué es peligroso:** el atacante tiene la contraseña correcta, así que no hay intentos fallidos. Cada evento por separado es legítimo; el patrón está en la secuencia.
- **Acción:** congelar la cuenta en cuanto el aparato nuevo y los cambios sensibles coinciden, antes del retiro.

## Campaña lenta (low and slow)
- **Señales:** intentos fallidos aislados desde una misma subred extranjera (`foreign_fail`) en 5 o más cuentas distintas, espaciados por horas para no disparar los límites por IP.
- **Por qué es peligroso:** ningún vigilante con memoria corta ve más de un intento a la vez. El atacante suele volver después por otro camino, por ejemplo con un proxy residencial y un aparato de una granja.
- **Acción:** bloquear la subred y vigilar las cuentas atacadas; si una de ellas entra con un aparato marcado, congelarla.

## Escala de decisión
- **BLOCK (4 puntos o más):** congelar la cuenta o bloquear el origen.
- **ALERT (3 puntos):** avisar a un analista sin bloquear.
- **ALLOW (menos de 3):** dejar pasar.
- Cada tipo de señal cuenta una sola vez (la más grave). Los patrones de campaña lenta y granja suman 3 puntos; la posible tableta familiar suma 2.
