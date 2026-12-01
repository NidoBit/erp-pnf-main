export function validarRfcCliente(rfc: string, tipoPersona: "moral" | "fisica"): string | null {
  if (!rfc) return "Escribe el RFC del cliente.";

  const personaMoral = tipoPersona === "moral";
  const longitud = personaMoral ? 12 : 13;
  if (rfc.length !== longitud) {
    return `Escribe los ${longitud} caracteres del RFC de la persona ${personaMoral ? "moral" : "física"}, incluida la homoclave.`;
  }
  if (!/^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/.test(rfc)) {
    return "Revisa el orden del RFC. Primero van las letras, después los seis dígitos de la fecha y al final los tres caracteres de la homoclave.";
  }
  return null;
}
