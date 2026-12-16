export type Cliente = {
  slug: string
  nome: string // aparece no topo e na marca d'água da foto
  cidade?: string
  whatsapp: string // só dígitos, com DDI e DDD: 5531999999999
  cor: string // cor de destaque da marca
}

/**
 * Cadastre cada cliente aqui. O mesmo site atende todos:
 *   https://seu-dominio/?c=studio-exemplo
 */
export const CLIENTES: Record<string, Cliente> = {
  demo: {
    slug: 'demo',
    nome: 'Studio Demonstração',
    cidade: 'Belo Horizonte',
    whatsapp: '5531999999999',
    cor: '#c98b8b',
  },
  'studio-exemplo': {
    slug: 'studio-exemplo',
    nome: 'Studio Exemplo',
    cidade: 'Contagem',
    whatsapp: '5531988888888',
    cor: '#b8956a',
  },
}

export function clienteAtual(): Cliente {
  const slug = new URLSearchParams(window.location.search).get('c') ?? 'demo'
  return CLIENTES[slug] ?? CLIENTES.demo
}
