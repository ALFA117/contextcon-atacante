import { appIcon } from "@/lib/app-icon";

// Ícono de 512 px para el manifest (instalar el sitio en el celular).
export function GET() {
  return appIcon(512);
}
