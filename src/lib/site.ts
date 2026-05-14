// Centraliza links externos para facilitar atualização.
export const WHATSAPP_NUMBER = "5541991062525";

export function whatsappLink(message: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
