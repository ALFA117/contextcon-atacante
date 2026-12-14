# Semilla 42

Corrida en Meko: conversación `db6a7994af5043d686f68428f0867377` del datapack `d4b28f60-4763-43bf-935e-02fe62afb77b`.

| Métrica | Sin memoria compartida | Memoria compartida (Meko) |
|---|---|---|
| Ataques detectados (de 5) | 3 | 5 |
| Frenados antes del primer retiro | 2 | 5 |
| Dinero robado | $84,500 | $0 |
| Dinero que intentaron sacar | $135,000 | $135,000 |
| Alertas falsas | 0 | 2 |
| Bloqueos falsos | 0 | 0 |
| Usuarios legítimos congelados | 0 | 0 |
| Consultas a memoria | 0 | 105 |
| Señales guardadas | 0 | 75 |
| **Por ataque** | | |
| A1-credential_stuffing | bloqueado en #313 (30 eventos antes del daño) | bloqueado en #313 (30 eventos antes del daño) |
| A2-impossible_travel | bloqueado en #719 (7 eventos antes del daño) | bloqueado en #719 (7 eventos antes del daño) |
| A3-device_farm | no lo vio, robó $12,500 | bloqueado en #676 (3 eventos antes del daño) |
| A4-full_ato | solo alerta en #1370, robó $45,000 | bloqueado en #1370 (2 eventos antes del daño) |
| A5-low_and_slow | no lo vio, robó $27,000 | bloqueado en #456 (1201 eventos antes del daño) |

## Explicaciones del Investigador

Modelo `openai/gpt-oss-20b` en Groq · 13 explicaciones · 6534 tokens · 8 búsquedas en la base de conocimiento · 13 trazas y 11 reportes guardados en Meko.

### #313 · BLOCK · login_fail de u005 · ataque A1-credential_stuffing

Se bloqueó la IP 45.83.244.123 porque el patrón “Intentos fallidos masivos desde la misma IP” se activó: el agente *vigilante-login* reportó el evento #313 con +1 y, en el mismo evento, +3 por haber fallado en 5 cuentas distintas en menos de 10 minutos. Al bloquear la dirección origen se evitó que el atacante continuara intentando credenciales, sin afectar la cuenta u005.

<details><summary>Señales (4 puntos)</summary>

- **foreign_fail** (+1) por *vigilante-login* en el evento #313: Intento fallido en la cuenta u005 desde Ámsterdam (NL), IP 45.83.244.123, subred 45.83.244.
- **ip_bruteforce** (+3) por *vigilante-login* en el evento #313: La IP 45.83.244.123 falló el inicio de sesión en 5 cuentas distintas en menos de 10 minutos (relleno de credenciales).

</details>

### #456 · BLOCK · login_fail de u016 · ataque A5-low_and_slow

Se bloqueó la IP 185.220.103.100 (y la subred 185.220.103) porque el patrón “Campaña lenta de múltiples cuentas” se activó: el agente *investigador* reportó en el evento #47 que esa subred había fallado en 5 cuentas distintas en 8 horas. El agente *vigilante-login* aportó la señal del intento fallido en la cuenta u016 (evento #456). Al bloquear la fuente se evitó que el atacante continuara intentando acceder a la cuenta u016 y a otras cuentas en la misma subred.

<details><summary>Señales (4 puntos)</summary>

- **foreign_fail** (+1) por *vigilante-login* en el evento #456: Intento fallido en la cuenta u016 desde Ámsterdam (NL), IP 185.220.103.100, subred 185.220.103.
- **slow_campaign** (+3) por *investigador* en el evento #47: La subred 185.220.103 ha fallado en 5 cuentas distintas desde el evento #47: en 8 horas: es una campaña lenta.

</details>

### #676 · BLOCK · login_ok de u033 · ataque A3-device_farm

Se bloqueó la cuenta u033 porque el patrón “Dispositivo nuevo en múltiples cuentas” se activó: el agente *vigilante‑dispositivos* reportó el login con el aparato dev‑07d33f desde CDMX (evento #676) y el investigador confirmó que ese mismo dispositivo apareció en tres cuentas distintas (evento #659), indicando una granja de dispositivos. Al congelar la cuenta se evitó que se retirara dinero antes de que se pudiera verificar la legitimidad del acceso.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #676: La cuenta u033 entró con un aparato nuevo (dev-07d33f) desde CDMX, IP 189.216.74.200.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 3 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #703 · BLOCK · login_ok de u014 · ataque A3-device_farm

Se bloqueó la cuenta u014 porque el patrón “Dispositivo nuevo en múltiples cuentas” se activó: el agente *vigilante‑dispositivos* reportó en el evento #703 que la cuenta entró con el aparato dev‑07d33f desde Guadalajara, y el investigador confirmó en el evento #659 que ese mismo dispositivo había aparecido en cuatro cuentas distintas, indicando una granja de dispositivos. Al congelar la cuenta se evitó que se retirara dinero antes de que se pudiera verificar la legitimidad del acceso.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #703: La cuenta u014 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.173.96.64.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 4 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #719 · BLOCK · login_ok de u047 · ataque A2-impossible_travel

Se bloqueó la cuenta u047 porque el patrón “Viaje imposible” se activó: el inicio de sesión desde Moscú (IP 95.30.90.190) con un dispositivo nuevo (dev‑af3605) ocurrió en menos de 5 min tras una sesión en Puebla, lo que excede la distancia de 10 721 km. Los agentes *vigilante‑dispositivos* y *vigilante‑login* aportaron las señales del evento #719, y la acción evitó que se pudiera retirar dinero antes de que la cuenta quedara congelada.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #719: La cuenta u047 entró con un aparato nuevo (dev-af3605) desde Moscú, IP 95.30.90.190.
- **foreign_login** (+1) por *vigilante-login* en el evento #719: Inicio de sesión de u047 desde Moscú (RU), IP 95.30.90.190.
- **impossible_travel** (+3) por *vigilante-login* en el evento #719: Viaje imposible en u047: de Puebla a Moscú (10721 km) en 5 minutos.

</details>

### #756 · BLOCK · login_ok de u021 · ataque A3-device_farm

Se bloqueó la cuenta u021 porque el patrón “Dispositivo nuevo en ubicación inusual” se activó: el agente *vigilante-dispositivos* reportó el login con el nuevo aparato dev‑07d33f desde Monterrey (evento #756), y el agente *investigador* confirmó que ese mismo dispositivo aparece en cinco cuentas distintas (evento #659), indicando una granja de dispositivos. Además, *vigilante-comportamiento* mostró un cambio de contraseña desde la misma ubicación (evento #708), reforzando la sospecha de actividad fraudulenta. El bloqueo evitó que la cuenta se congelara antes de que se pudiera retirar dinero.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #756: La cuenta u021 entró con un aparato nuevo (dev-07d33f) desde Monterrey, IP 189.221.2.68.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #708: La cuenta u021 hizo password_change desde Monterrey, aparato dev-897a2f.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 5 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #853 · BLOCK · login_ok de u048 · ataque A3-device_farm

Se bloqueó la cuenta u048 porque el patrón “Dispositivo nuevo en ubicación inesperada” se activó: el agente *vigilante‑dispositivos* reportó el login con el nuevo aparato dev‑07d33f desde Guadalajara (evento #853), y el agente *investigador* confirmó que ese mismo dispositivo aparece en seis cuentas distintas (evento #659), indicando una granja de dispositivos. Además, *vigilante‑comportamiento* mostró un cambio de contraseña reciente desde la misma ubicación (evento #799), reforzando la sospecha de fraude. El bloqueo evitó que la cuenta pudiera transferir fondos antes de que se verificara la autenticidad del acceso.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #853: La cuenta u048 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.241.248.105.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #799: La cuenta u048 hizo password_change desde Guadalajara, aparato dev-efa6c2.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 6 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #958 · BLOCK · login_ok de u026 · ataque A3-device_farm

Se bloqueó la cuenta u026 porque el patrón “Dispositivo nuevo en ubicación sospechosa” se activó: el agente *vigilante‑dispositivos* reportó el login con el nuevo aparato dev‑07d33f desde Guadalajara (evento #958), y el agente *vigilante‑comportamiento* confirmó que la misma cuenta había cambiado la contraseña desde la misma ciudad (evento #475). Además, el investigador *investigador* identificó que dev‑07d33f pertenece a una granja de dispositivos usados en siete cuentas distintas (evento #659). Con esta acción se evitó que la cuenta pudiera transferir fondos antes de que se detectara la actividad fraudulenta.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #958: La cuenta u026 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.128.57.103.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #475: La cuenta u026 hizo password_change desde Guadalajara, aparato dev-5af6cb.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 7 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #1050 · BLOCK · login_ok de u044 · ataque A3-device_farm

Se bloqueó la cuenta u044 porque el patrón “Dispositivo nuevo en múltiples cuentas” se activó: el agente *vigilante‑dispositivos* reportó el login con el nuevo aparato dev‑07d33f (evento #1050) y el investigador confirmó que ese mismo dispositivo apareció en ocho cuentas distintas (evento #659). Al congelar la cuenta se evitó que se retirara dinero antes de que se verificara la legitimidad del acceso.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1050: La cuenta u044 entró con un aparato nuevo (dev-07d33f) desde Puebla, IP 189.215.98.221.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 8 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #1370 · BLOCK · email_change de u017 · ataque A4-full_ato

Se bloqueó la cuenta u017 porque el patrón “Cambios sensibles en corto tiempo” se activó: el usuario cambió su correo y realizó otro cambio sensible en menos de 30 min, ambos desde un nuevo dispositivo (dev‑617377) y la misma IP 187.163.151.152 en Puebla. Los agentes *vigilante‑dispositivos* (evento #1368) y *vigilante‑comportamiento* (eventos #1370) aportaron las señales. Al congelar la cuenta se evitó que se retirara dinero antes de verificar la autenticidad del cambio.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1368: La cuenta u017 entró con un aparato nuevo (dev-617377) desde Puebla, IP 187.163.151.152.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #1370: La cuenta u017 hizo email_change desde Puebla, aparato dev-617377.
- **change_burst** (+2) por *vigilante-comportamiento* en el evento #1370: La cuenta u017 hizo 2 cambios sensibles en menos de 30 minutos.

</details>

### #1416 · ALERT · payout de u031 · evento legítimo (alerta falsa)

Se generó una alerta porque la cuenta u031 realizó un cambio de contraseña y, menos de una hora después, retiró $4,000 desde un dispositivo nuevo y una IP que no coincide con su ubicación habitual. El patrón “Cambio sensible seguido de retiro inmediato” se activó gracias a los agentes *vigilante‑comportamiento* que detectaron el evento #1393 (cambio de contraseña) y el evento #1416 (payout). Al bloquear la transacción se evitó un posible fraude de cuenta comprometida.

<details><summary>Señales (3 puntos)</summary>

- **account_change** (+1) por *vigilante-comportamiento* en el evento #1393: La cuenta u031 hizo password_change desde Querétaro, aparato dev-fa5857.
- **payout_after_change** (+2) por *vigilante-comportamiento* en el evento #1416: La cuenta u031 retiró $4000 menos de una hora después de un cambio sensible.

</details>

### #1498 · ALERT · password_change de u001 · evento legítimo (alerta falsa)

Se tomó la decisión de generar una alerta con 3 puntos porque la cuenta u001 realizó un cambio de contraseña desde Monterrey con un dispositivo nuevo (dev‑8a907d), lo que coincide con el patrón de “Cambio de contraseña en ubicación inesperada”. El agente *vigilante‑dispositivos* aportó la señal del evento #356 indicando un nuevo aparato, y el agente *vigilante‑login* aportó la señal del evento #309 con un intento fallido desde Ámsterdam, lo que refuerza la sospecha de actividad anómala. Al emitir la alerta en lugar de bloquear, se evitó interrumpir al usuario legítimo mientras se mantiene la supervisión de un analista para investigar la posible intrusión.

<details><summary>Señales (3 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #356: La cuenta u001 entró con un aparato nuevo (dev-73eb43) desde Monterrey, IP 189.236.171.45.
- **foreign_fail** (+1) por *vigilante-login* en el evento #309: Intento fallido en la cuenta u001 desde Ámsterdam (NL), IP 45.83.244.123, subred 45.83.244.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #1498: La cuenta u001 hizo password_change desde Monterrey, aparato dev-8a907d.

</details>

### #1653 · BLOCK · login_ok de u003 · ataque A5-low_and_slow

Se bloqueó la cuenta u003 porque el patrón “Dispositivo nuevo en múltiples cuentas” se activó: el agente *vigilante-dispositivos* reportó el login con el nuevo aparato dev‑07d33f desde Guadalajara (evento #1653) y el investigador confirmó que ese mismo dispositivo apareció en 9 cuentas distintas (evento #659), indicando una granja de dispositivos. Con la acción de bloqueo se evitó que la cuenta pudiera transferir fondos antes de que se verificara la legitimidad del acceso.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1653: La cuenta u003 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.251.154.57.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 9 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>
