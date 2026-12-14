export const storeConfig = {
  // Identidad de la tienda (fácil de editar tras hablar con el cliente)
  name: 'Mi Tienda Online',
  tagline: 'Calidad y entregas rápidas directo a tu puerta',
  logoUrl: '', // Si está vacío, muestra el nombre con icono
  currency: '$',
  whatsappNumber: '5356901243', // Formato internacional sin '+'

  // Colores principales (usa clases estándar de Tailwind o cámbialas aquí)
  theme: {
    primaryBg: 'bg-emerald-600 hover:bg-emerald-700',
    primaryText: 'text-emerald-600',
    primaryBorder: 'border-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700',
    heroGradient: 'from-slate-900 via-slate-800 to-emerald-950',
  },

  // Textos de portada
  hero: {
    title: 'Descubre nuestros productos destacados',
    subtitle: 'Explora el catálogo, arma tu carrito y haz tu pedido en segundos.',
    ctaText: 'Ver catálogo',
  },
}