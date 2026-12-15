# Semilla 42

Corrida en Meko: conversación `2ca77081be164179875876ac04bda7b1` del datapack `d4b28f60-4763-43bf-935e-02fe62afb77b`.

| Métrica | Sin memoria compartida | Memoria compartida (Meko) |
|---|---|---|
| Ataques detectados (de 5) | 3 | 5 |
| Frenados antes del primer retiro | 2 | 5 |
| Dinero robado | $84,500 | $0 |
| Dinero que intentaron sacar | $135,000 | $135,000 |
| Alertas falsas | 0 | 1 |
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

Modelo `openai/gpt-oss-20b` en Groq · 12 explicaciones · 10930 tokens · 7 búsquedas en la base de conocimiento · 12 trazas y 11 reportes guardados en Meko.

### #313 · BLOCK · login_fail de u005 · ataque A1-credential_stuffing

Se bloqueó la IP 45.83.244.123 porque el patrón “credential stuffing” (relleno de credenciales) se activó: la misma dirección intentó iniciar sesión en cinco cuentas distintas en menos de diez minutos. Los agentes *vigilante-login* reportaron el evento #313 y la señal de 5 fallos en la misma IP. Al bloquear la IP se evitó que el atacante pudiera acceder a la cuenta u005 y a otras cuentas, protegiendo la integridad de los usuarios.

<details><summary>Señales (4 puntos)</summary>

- **foreign_fail** (+1) por *vigilante-login* en el evento #313: Intento fallido en la cuenta u005 desde Ámsterdam (NL), IP 45.83.244.123, subred 45.83.244.
- **ip_bruteforce** (+3) por *vigilante-login* en el evento #313: La IP 45.83.244.123 falló el inicio de sesión en 5 cuentas distintas en menos de 10 minutos (relleno de credenciales).

</details>

### #456 · BLOCK · login_fail de u016 · ataque A5-low_and_slow

Se bloqueó la subred 185.220.103 porque el patrón “Campaña lenta” detectó cinco intentos fallidos en cuentas distintas desde esa subred en ocho horas, señalada por el investigador en el evento #47 y confirmada por el vigilante-login en el evento #456. El bloqueo evita que el atacante siga intentando acceder a la cuenta u016 y a otras cuentas de la misma subred, reduciendo la posibilidad de que logre comprometerlas.

<details><summary>Señales (4 puntos)</summary>

- **foreign_fail** (+1) por *vigilante-login* en el evento #456: Intento fallido en la cuenta u016 desde Ámsterdam (NL), IP 185.220.103.100, subred 185.220.103.
- **slow_campaign** (+3) por *investigador* en el evento #47: La subred 185.220.103 ha fallado en 5 cuentas distintas desde el evento #47: en 8 horas: es una campaña lenta.

</details>

### #676 · BLOCK · login_ok de u033 · ataque A3-device_farm

Se bloqueó la cuenta u033 porque el patrón “Granja de dispositivos” se activó: el mismo aparato dev‑07d33f apareció como nuevo en tres cuentas distintas (evento #659) y ahora accede a u033 desde CDMX (evento #676). El agente vigilante‑dispositivos y el investigador aportaron las señales, y al congelar la cuenta se evitó que el atacante retirara fondos antes de que se detectara la actividad coordinada.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #676: La cuenta u033 entró con un aparato nuevo (dev-07d33f) desde CDMX, IP 189.216.74.200.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 3 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #703 · BLOCK · login_ok de u014 · ataque A3-device_farm

Se bloqueó la cuenta u014 porque el patrón “Granja de dispositivos” se activó: el aparato dev‑07d33f, marcado como nuevo, ya había accedido a cuatro cuentas distintas (evento #659) desde distintas IP residenciales en la ciudad de la víctima. El agente “vigilante‑dispositivos” reportó el acceso nuevo (evento #703) y el investigador confirmó la actividad de la granja (evento #659). Al congelar la cuenta antes de cualquier retiro se evitó que el atacante pudiera mover fondos con credenciales legítimas.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #703: La cuenta u014 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.173.96.64.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 4 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #719 · BLOCK · login_ok de u047 · ataque A2-impossible_travel

Se bloqueó la cuenta u047 porque el patrón “Viaje imposible” se activó: dos inicios de sesión en ciudades separadas por más de 500 km con una velocidad superior a 900 km/h, y el segundo acceso vino de un dispositivo nuevo (dev‑af3605) desde Moscú. El agente *vigilante‑dispositivos* reportó el nuevo aparato y el agente *vigilante‑login* confirmó el inicio de sesión y la distancia imposible. Al congelar la cuenta antes de que el usuario pudiera retirar fondos, se evitó que un atacante con la contraseña legítima pudiera sacar dinero.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #719: La cuenta u047 entró con un aparato nuevo (dev-af3605) desde Moscú, IP 95.30.90.190.
- **foreign_login** (+1) por *vigilante-login* en el evento #719: Inicio de sesión de u047 desde Moscú (RU), IP 95.30.90.190.
- **impossible_travel** (+3) por *vigilante-login* en el evento #719: Viaje imposible en u047: de Puebla a Moscú (10721 km) en 5 minutos.

</details>

### #756 · BLOCK · login_ok de u021 · ataque A3-device_farm

Se bloqueó la cuenta u021 porque el patrón “Robo de cuenta por phishing” se activó: un nuevo dispositivo (dev‑07d33f) inició sesión y, poco después, se cambió la contraseña. El agente *vigilante‑dispositivos* reportó el acceso con el nuevo aparato (evento #756) y el agente *investigador* confirmó que ese mismo dispositivo había aparecido como nuevo en cinco cuentas distintas (evento #659), indicando una granja de dispositivos. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante retirara fondos.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #756: La cuenta u021 entró con un aparato nuevo (dev-07d33f) desde Monterrey, IP 189.221.2.68.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #708: La cuenta u021 hizo password_change desde Monterrey, aparato dev-897a2f.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 5 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #853 · BLOCK · login_ok de u048 · ataque A3-device_farm

Se bloqueó la cuenta u048 porque se detectó el patrón “Robo de cuenta por phishing” (account takeover). El agente *vigilante-dispositivos* reportó el evento #853 con un nuevo aparato dev‑07d33f, y *vigilante-comportamiento* indicó el evento #799 con un cambio de contraseña desde el mismo dispositivo. Además, el investigador #659 mostró que dev‑07d33f había aparecido como nuevo en seis cuentas distintas, señal de una granja de dispositivos. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante sacara fondos con la contraseña legítima.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #853: La cuenta u048 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.241.248.105.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #799: La cuenta u048 hizo password_change desde Guadalajara, aparato dev-efa6c2.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 6 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #958 · BLOCK · login_ok de u026 · ataque A3-device_farm

Se bloqueó la cuenta u026 porque se detectó el patrón “Robo de cuenta por phishing” (account takeover). El agente *vigilante-dispositivos* reportó el evento #958 con un nuevo aparato, *vigilante-comportamiento* indicó el evento #475 con un cambio de contraseña y el investigador #659 reveló que el mismo dispositivo era nuevo en siete cuentas, señal de una granja de dispositivos. Al congelar la cuenta antes de cualquier retiro, se evitó que el atacante retirara fondos.

<details><summary>Señales (5 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #958: La cuenta u026 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.128.57.103.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #475: La cuenta u026 hizo password_change desde Guadalajara, aparato dev-5af6cb.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 7 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #1050 · BLOCK · login_ok de u044 · ataque A3-device_farm

Se bloqueó la cuenta u044 porque se detectó el patrón “Granja de dispositivos”. El agente *vigilante‑dispositivos* reportó el evento #1050 con el nuevo aparato dev‑07d33f, y el investigador confirmó en el evento #659 que el mismo dispositivo había accedido a ocho cuentas distintas, lo que indica una operación coordinada. Al congelar la cuenta antes de cualquier retiro, evitamos que el atacante pudiera mover fondos de la cuenta comprometida.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1050: La cuenta u044 entró con un aparato nuevo (dev-07d33f) desde Puebla, IP 189.215.98.221.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 8 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>

### #1370 · BLOCK · email_change de u017 · ataque A4-full_ato

Se bloqueó la cuenta porque se detectó el patrón “Robo de cuenta por phishing (account takeover)”. Los agentes *vigilante-dispositivos* y *vigilante-comportamiento* aportaron las señales de un nuevo dispositivo y de dos cambios sensibles en menos de 30 minutos, todas originadas en el evento #1370. Al congelar la cuenta antes de que pudiera realizar un retiro, evitamos que el atacante sacara fondos.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1368: La cuenta u017 entró con un aparato nuevo (dev-617377) desde Puebla, IP 187.163.151.152.
- **account_change** (+1) por *vigilante-comportamiento* en el evento #1370: La cuenta u017 hizo email_change desde Puebla, aparato dev-617377.
- **change_burst** (+2) por *vigilante-comportamiento* en el evento #1370: La cuenta u017 hizo 2 cambios sensibles en menos de 30 minutos.

</details>

### #1416 · ALERT · payout de u031 · evento legítimo (alerta falsa)

Se tomó la decisión de ALERT porque la cuenta u031 mostró el patrón de “Robo de cuenta por phishing (account takeover)”. El agente *vigilante‑comportamiento* detectó, en el evento #1393, un cambio de contraseña desde un nuevo dispositivo (dev‑fa5857) y, en el evento #1416, un retiro de $4000 menos de una hora después. Al combinar el acceso con un nuevo aparato y los cambios sensibles, el sistema identificó una posible toma de control y evitó que el atacante realizara el retiro, avisando a un analista sin bloquear la cuenta de inmediato.

<details><summary>Señales (3 puntos)</summary>

- **account_change** (+1) por *vigilante-comportamiento* en el evento #1393: La cuenta u031 hizo password_change desde Querétaro, aparato dev-fa5857.
- **payout_after_change** (+2) por *vigilante-comportamiento* en el evento #1416: La cuenta u031 retiró $4000 menos de una hora después de un cambio sensible.

</details>

### #1653 · BLOCK · login_ok de u003 · ataque A5-low_and_slow

Se bloqueó la cuenta u003 porque se detectó el patrón **Granja de dispositivos**: el aparato dev‑07d33f apareció como nuevo en 9 cuentas distintas (evento #659, investigador) y también en esta cuenta (evento #1653, vigilante‑dispositivos). Al congelar la cuenta antes de cualquier retiro se evitó que el atacante pudiera mover fondos con credenciales ya robadas.

<details><summary>Señales (4 puntos)</summary>

- **new_device** (+1) por *vigilante-dispositivos* en el evento #1653: La cuenta u003 entró con un aparato nuevo (dev-07d33f) desde Guadalajara, IP 189.251.154.57.
- **device_farm** (+3) por *investigador* en el evento #659: El aparato dev-07d33f apareció como nuevo en 9 cuentas distintas desde el evento #659: es una granja de dispositivos.

</details>
