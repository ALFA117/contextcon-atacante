# Semilla 42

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
