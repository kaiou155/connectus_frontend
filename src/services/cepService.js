export async function buscarCep(cep) {
  const digitos = String(cep).replace(/\D/g, '');
  if (digitos.length !== 8) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const r = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, {
      signal: controller.signal,
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (d.erro) return { naoEncontrado: true };
    return {
      logradouro: d.logradouro,
      bairro: d.bairro,
      cidade: d.localidade,
      estado: d.uf,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
