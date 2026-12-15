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

Modelo `openai/gpt-oss-20b` en Groq · 13 explicaciones · 11968 tokens · 8 búsquedas en la base de conocimiento · 13 trazas y 11 reportes guardados en Meko.

### #313 · BLOCK · login_fail de u005 · ataque A1-credential_stuffing

Se bloqueó la IP 45.83.244.123 porque el patrón “credential stuffing” (relleno de credenciales) se activó: la misma IP falló en cinco cuentas distintas en menos de diez minutos. Los agentes *vigilante-login* reportaron el evento #313 y el segundo evento de la misma IP, lo que indica un ataque automatizado. Al bloquear la IP evitamos que el atacante siga intentando acceder a otras cuentas y prevenimos posibles robos de credenciales.

<details><summary>Señales (4 puntos)</summary>

- **foreign_fail** (+1) por *vigilante-login* en el evento #313: Intento fallido en la cuenta u005 desde Ámsterdam (NL), IP 45.83.244.123, subred 45.83.244.
- **ip_bruteforce** (+3) por *vigilante-login* en el evento #313: La IP 45.83.244.123 falló el inicio de sesión en 5 cuentas distintas en menos de 10 minutos (relleno de credenciales).

</details>

### #456 · BLOCK · login_fail de u016 · ataque A5-low_and_slow

Se bloqueó la IP y subred 185.220.103 porque el patrón “Campaña lenta” se activó: cinco intentos fallidos en cuentas distintas desde la misma subred extranjera, con intervalos de horas. El agente *vigilante-login* reportó el evento #456 y el investigador confirmó la campaña con el evento #47. Al bloquear la subred se evitó que el atacante continuara probando credenciales en otras cuentas sin que la víctima fuese bloqueada.

<details><summary>Señales (4 puntos)</summary>

- **foreign_fail** (+1) por *vigilante-login* en el evento #456: Intento fallido en la cuenta u016 desde Ámsterdam (NL), IP 185.220.103.100, subred 185.220.103.
- **slow_campaign** (+3) por *investigador* en el evento #47: La subred 185.220.103 ha fallado en 5 cuentas distintas desde el evento #47: en 8 horas: es una campaña lenta.

</details>

### #676 · BLOCK · login_ok de u033 · ataque A3-device_farm

Se bloqueó la cuenta u033 porque el patrón “Granja de dispositivos” se activó: el mismo aparato dev‑07d33f apareció como nuevo en tres cuentas distintas (evento #659) y ahora accede a u033 desde CDMX (evento #676). El agente vigilante‑dispositivos y el investigador aportaron las señales. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante retirara fondos.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #676: La cuenta u033 entró con un aparato nuevo (dev-07d33f) desde CDMX, IP 189.216.74.200.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 3 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #703 · BLOCK · login_ok de u014 · ataque A3-device_farm

Se bloqueó la cuenta u014 porque el patrón “Granja de dispositivos” se activó: el aparato dev‑07d33f, registrado como nuevo en el evento #703, ya había aparecido en cuatro cuentas distintas (evento #659) en la misma ciudad, lo que indica una botnet. El agente vigilante‑dispositivos y el investigador aportaron las señales. Al congelar la cuenta antes de cualquier retiro se evitó que el atacante pudiera mover fondos.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #703: La cuenta u014 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.173.96.64.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 4 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #719 · BLOCK · login_ok de u047 · ataque A2-impossible_travel

Se bloqueó la cuenta u047 porque el patrón “Viaje imposible” se activó: dos inicios de sesión en ciudades a más de 500 km (Puebla y Moscú) con una velocidad de 10 721 km en 5 minutos, algo imposible para un viajero real. El agente *vigilante-dispositivos* reportó el nuevo aparato dev‑af3605 y el agente *vigilante-login* registró ambos inicios de sesión. Al congelar la cuenta antes de que el atacante pudiera retirar fondos se evitó un posible robo de fondos.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #719: La cuenta u047 entró con un aparato nuevo (dev-af3605) desde Moscú, IP 95.30.90.190.
- **foreign_login** (+1) por *vigilante-login* en el evento #719: Inicio de sesión de u047 desde Moscú (RU), IP 95.30.90.190.
- **impossible_travel** (+3) por *vigilante-login* en el evento #719: Viaje imposible en u047: de Puebla a Moscú (10721 km) en 5 minutos.

</details>

### #756 · BLOCK · login_ok de u021 · ataque A3-device_farm

Se bloqueó la cuenta u021 porque se detectó el patrón **“Robo de cuenta por phishing”**: un nuevo dispositivo (dev‑07d33f) inició sesión en Monterrey y, poco después, la misma cuenta cambió la contraseña con otro aparato nuevo (dev‑897a2f). El agente *vigilante‑dispositivos* reportó el acceso con el nuevo dispositivo en el evento #756, *vigilante‑comportamiento* registró el cambio de contraseña en el evento #708, y el investigador confirmó que dev‑07d33f había aparecido como nuevo en cinco cuentas distintas (evento #659), indicando una granja de dispositivos. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante retirara fondos.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #756: La cuenta u021 entró con un aparato nuevo (dev-07d33f) desde Monterrey, IP 189.221.2.68.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #708: La cuenta u021 hizo password_change desde Monterrey, aparato dev-897a2f.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 5 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #853 · BLOCK · login_ok de u048 · ataque A3-device_farm

Se bloqueó la cuenta u048 porque se detectó el patrón “Robo de cuenta por phishing” (account takeover). El agente *vigilante-dispositivos* reportó el evento #853 con un nuevo aparato (dev‑07d33f) y la IP 189.241.248.105, y el agente *vigilante-comportamiento* indicó el evento #799 con un cambio de contraseña en otro dispositivo. Además, el investigador #659 mostró que el mismo aparato había aparecido como nuevo en seis cuentas distintas, señal de una granja de dispositivos. Al combinar el nuevo dispositivo, el cambio de credenciales y la actividad de granja, se congeló la cuenta antes de que el atacante pudiera realizar un retiro, evitando así la pérdida de fondos.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #853: La cuenta u048 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.241.248.105.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #799: La cuenta u048 hizo password_change desde Guadalajara, aparato dev-efa6c2.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 6 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #958 · BLOCK · login_ok de u026 · ataque A3-device_farm

Se bloqueó la cuenta u026 porque se detectó el patrón “Robo de cuenta por phishing” (account takeover). El agente *vigilante-dispositivos* reportó el evento #958 con un nuevo aparato dev‑07d33f, y *vigilante-comportamiento* indicó el evento #475 con un cambio de contraseña desde el mismo lugar. Además, el investigador del evento #659 mostró que dev‑07d33f había aparecido como nuevo en siete cuentas distintas, señal de una granja de dispositivos. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante retirara fondos.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #958: La cuenta u026 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.128.57.103.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #475: La cuenta u026 hizo password_change desde Guadalajara, aparato dev-5af6cb.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 7 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #1050 · BLOCK · login_ok de u044 · ataque A3-device_farm

Se bloqueó la cuenta u044 porque el patrón “Granja de dispositivos” se activó: el aparato dev‑07d33f, registrado como nuevo en el evento #1050, ya había aparecido en ocho cuentas distintas (evento #659). El agente vigilante‑dispositivos y el investigador aportaron esas señales. Al congelar la cuenta antes de cualquier retiro, evitamos que el atacante pudiera mover fondos con credenciales ya robadas.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1050: La cuenta u044 entró con un aparato nuevo (dev-07d33f) desde Puebla, IP 189.215.98.221.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 8 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #1370 · BLOCK · email_change de u017 · ataque A4-full_ato

Se bloqueó la cuenta porque se detectó el patrón “Robo de cuenta por phishing” (account takeover). El agente *vigilante-dispositivos* reportó en el evento #1368 que la cuenta u017 accedió con un dispositivo nuevo (dev‑617377) desde Puebla, y el agente *vigilante-comportamiento* indicó en el evento #1370 que la misma cuenta cambió su correo y realizó dos cambios sensibles en menos de 30 minutos. Al combinar el nuevo dispositivo con los cambios sensibles, se concluyó que un atacante con la contraseña correcta estaba intentando transferir fondos, por lo que se congeló la cuenta antes de que pudiera realizar un retiro.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1368: La cuenta u017 entró con un aparato nuevo (dev-617377) desde Puebla, IP 187.163.151.152.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #1370: La cuenta u017 hizo email_change desde Puebla, aparato dev-617377.
- **change_burst** (+2) por *vigilante-comportamiento* en el evento #1370: La cuenta u017 hizo 2 cambios sensibles en menos de 30 minutos.

</details>

### #1416 · ALERT · payout de u031 · evento legítimo (alerta falsa)

Se tomó la decisión de ALERT porque se detectó el patrón **Robo de cuenta por phishing (account takeover)**: el agente *vigilante‑comportamiento* reportó que la cuenta u031 cambió su contraseña desde un nuevo dispositivo (evento #1393) y, menos de una hora después, realizó un retiro de $4000 (evento #1416). Al combinar el cambio sensible y el retiro inmediato, se concluyó que el atacante tenía la contraseña correcta y se evitó que la cuenta se congelara antes del pago, manteniendo la alerta para análisis humano.

<details><summary>Señales (3 puntos)</summary>

- **account_change** (+1) por *vigilante-comportamiento* en el evento #1393: La cuenta u031 hizo password_change desde Querétaro, aparato dev-fa5857.
- **payout_after_change** (+2) por *vigilante-comportamiento* en el evento #1416: La cuenta u031 retiró $4000 menos de una hora después de un cambio sensible.

</details>

### #1498 · ALERT · password_change de u001 · evento legítimo (alerta falsa)

Se tomó la decisión de ALERT porque el patrón “Robo de cuenta por phishing (account takeover)” se detectó: el usuario u001 cambió su contraseña desde un nuevo dispositivo en Monterrey, y previamente había intentado iniciar sesión fallidamente desde Ámsterdam. Los agentes vigilante‑dispositivos (evento #356) y vigilante‑login (evento #309) aportaron las señales de nuevo dispositivo y de intento fallido, respectivamente, mientras que el evento #1498 confirmó el cambio de contraseña. Al congelar la cuenta antes de un posible retiro, se evitó que el atacante, que ya poseía la contraseña, pudiera acceder y realizar transacciones.

<details><summary>Señales (3 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #356: La cuenta u001 entró con un aparato nuevo (dev-73eb43) desde Monterrey, IP 189.236.171.45.
- **foreign_fail** (+1) por *vigilante-login* en el evento #309: Intento fallido en la cuenta u001 desde Ámsterdam (NL), IP 45.83.244.123, subred 45.83.244.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #1498: La cuenta u001 hizo password_change desde Monterrey, aparato dev-8a907d.

</details>

### #1653 · BLOCK · login_ok de u003 · ataque A5-low_and_slow

Se bloqueó la cuenta u003 porque se detectó el patrón “Granja de dispositivos”. El agente *vigilante-dispositivos* reportó el evento #1653 con un nuevo aparato (dev‑07d33f) y el investigador confirmó el evento #659, donde el mismo dispositivo apareció en 9 cuentas distintas, indicando una granja. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante accediera a fondos.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1653: La cuenta u003 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.251.154.57.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 9 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>
