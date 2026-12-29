/**
 * Temas del blog. generate.mjs toma el primero que todavía no tenga su .html en landing/blog.
 * Foco (2026-10-30): búsquedas de Argentina. Vale cualquier tema relevante para restaurantes y distribuidoras
 * (compras, proveedores, costos, costo por plato y CMV, apertura y operación del local).
 * audience: "restaurante" (default) o "proveedor" (distribuidoras que le venden a restaurantes).
 * market: "ar" (default) o "es". Desde 2026-11-07 generate.mjs alterna un día España y otro Argentina.
 * @type {{ slug: string; title: string; keyword: string; category: string; audience?: "restaurante" | "proveedor"; market?: "ar" | "es" }[]}
 */
// Dic 2026: 14 notas cortas de costeo y una de franquicias se fusionaron en notas más completas
// (ver MERGES en relink.mjs). No volver a agregar esos slugs: tienen redirección 301.
const topics = [
  // --- ESPAÑA (vocabulario de hostelería; slugs distintos de las notas de Argentina) ---
  { slug: "escandallo-cocina-como-hacerlo", title: "Escandallo de cocina: qué es y cómo hacerlo paso a paso", keyword: "escandallo", category: "recetas", market: "es" },
  { slug: "proveedores-hosteleria-como-elegir", title: "Proveedores de hostelería: cómo elegirlos y comparar sus tarifas", keyword: "proveedores de hostelería", category: "proveedores", market: "es" },
  { slug: "coste-por-plato-hosteleria", title: "Cómo calcular el coste de un plato en hostelería", keyword: "calcular coste plato", category: "costos", market: "es" },
  { slug: "reducir-costes-restaurante", title: "Cómo reducir costes en un restaurante sin perder calidad", keyword: "reducir costes restaurante", category: "costos", market: "es" },
  { slug: "control-albaranes-hosteleria", title: "Control de albaranes en hostelería: cómo revisar lo que te entregan", keyword: "albaranes hostelería", category: "compras", market: "es" },
  { slug: "appcc-restaurante-compras", title: "APPCC en el restaurante: qué exige en la recepción de mercancía", keyword: "appcc restaurante", category: "gestion", market: "es" },
  { slug: "alergenos-carta-restaurante", title: "Alérgenos en la carta del restaurante: qué dice la normativa y cómo cumplirla", keyword: "alérgenos carta restaurante", category: "recetas", market: "es" },
  { slug: "precio-menu-del-dia", title: "Cómo poner precio al menú del día sin perder margen", keyword: "precio menú del día", category: "costos", market: "es" },
  { slug: "pedidos-proveedores-hosteleria-whatsapp", title: "Pedidos a proveedores de hostelería por WhatsApp: cómo ordenarlos", keyword: "pedidos proveedores whatsapp", category: "compras", market: "es" },
  { slug: "proveedores-hosteleria-madrid", title: "Proveedores de hostelería en Madrid: cómo encontrarlos y elegirlos", keyword: "proveedores hostelería madrid", category: "proveedores", market: "es" },
  { slug: "proveedores-hosteleria-barcelona", title: "Proveedores de hostelería en Barcelona: cómo encontrarlos y elegirlos", keyword: "proveedores hostelería barcelona", category: "proveedores", market: "es" },
  { slug: "distribuidor-hosteleria-captar-restaurantes", title: "Distribuidor de hostelería: cómo conseguir más restaurantes como clientes", keyword: "distribuidor hostelería clientes", category: "proveedores", audience: "proveedor", market: "es" },
  { slug: "tarifas-distribuidor-hosteleria", title: "Tarifas por cliente para distribuidores de hostelería: cómo organizarlas", keyword: "tarifas distribuidor hostelería", category: "proveedores", audience: "proveedor", market: "es" },

  // --- ARGENTINA (van primero: generate.mjs toma el primero sin publicar) ---
  { slug: "calcular-precio-plato-restaurante", title: "Como calcular el precio de un plato en Argentina sin perder margen", keyword: "como calcular el precio de un plato", category: "costos" },
  { slug: "proveedores-gastronomicos-buenos-aires", title: "Proveedores gastronomicos en Buenos Aires: como encontrarlos y elegirlos", keyword: "proveedores gastronomicos buenos aires", category: "proveedores" },
  { slug: "cuanto-cuesta-abrir-restaurante-argentina", title: "Cuanto cuesta abrir un restaurante en Argentina: rubros que tenes que presupuestar", keyword: "cuanto cuesta abrir un restaurante", category: "gestion" },
  { slug: "mercado-central-compras-restaurante", title: "Comprar en el Mercado Central para tu restaurante: cuando conviene y como organizarte", keyword: "mercado central restaurante", category: "compras" },
  { slug: "planilla-costo-por-plato", title: "Planilla de costo por plato: que columnas lleva y como mantenerla al dia", keyword: "planilla costo por plato", category: "costos" },
  { slug: "proveedores-gastronomicos-cordoba", title: "Proveedores gastronomicos en Cordoba: como armar tu red de compras", keyword: "proveedores gastronomicos cordoba", category: "proveedores" },
  { slug: "proveedores-gastronomicos-rosario", title: "Proveedores gastronomicos en Rosario: como elegirlos y comparar precios", keyword: "proveedores gastronomicos rosario", category: "proveedores" },
  { slug: "proveedores-gastronomicos-mendoza", title: "Proveedores gastronomicos en Mendoza: como elegirlos y organizar los pedidos", keyword: "proveedores gastronomicos mendoza", category: "proveedores" },
  { slug: "menu-del-dia-costos-restaurante", title: "Menu del dia o ejecutivo: como definir precio y porciones para que deje margen", keyword: "menu ejecutivo costos", category: "costos" },
  { slug: "calcular-rentabilidad-restaurante", title: "Como calcular la rentabilidad de un restaurante plato por plato", keyword: "rentabilidad restaurante", category: "costos" },

  // --- COSTOS ---
  { slug: "como-reducir-costos-restaurante", title: "10 formas de reducir costos en tu restaurante sin bajar la calidad", keyword: "reducir costos restaurante", category: "costos" },
  { slug: "diferencia-food-cost-cmv", title: "Diferencia entre food cost y CMV: guia para no confundirlos", keyword: "food cost vs CMV", category: "costos" },
  { slug: "punto-equilibrio-restaurante", title: "Punto de equilibrio en un restaurante: como calcularlo", keyword: "punto equilibrio restaurante", category: "costos" },
  { slug: "controlar-merma-restaurante", title: "Como controlar la merma en tu restaurante y dejar de perder plata", keyword: "merma restaurante", category: "costos" },

  // --- RECETAS ---
  { slug: "ficha-tecnica-receta", title: "Ficha tecnica de receta: como armarla y para que sirve", keyword: "ficha tecnica receta", category: "recetas" },
  { slug: "rendimiento-materia-prima", title: "Rendimiento de materia prima: como calcularlo para costear mejor", keyword: "rendimiento materia prima", category: "recetas" },

  // --- COMPRAS ---
  { slug: "lista-compras-restaurante", title: "Como armar una lista de compras eficiente para tu restaurante", keyword: "lista compras restaurante", category: "compras" },
  { slug: "orden-compra-gastronomia", title: "Ordenes de compra en gastronomia: como profesionalizar tus pedidos", keyword: "orden compra gastronomia", category: "compras" },
  { slug: "compras-por-temporada-restaurante", title: "Compras por temporada: como aprovechar la estacionalidad en tu restaurante", keyword: "compras temporada restaurante", category: "compras" },
  { slug: "negociar-precios-proveedores", title: "Como negociar precios con proveedores gastronomicos", keyword: "negociar precios proveedores", category: "compras" },
  { slug: "comprar-volumen-restaurante", title: "Comprar en volumen: cuando conviene y cuando no en gastronomia", keyword: "comprar volumen restaurante", category: "compras" },
  { slug: "control-stock-restaurante", title: "Control de stock en restaurantes: metodos y buenas practicas", keyword: "control stock restaurante", category: "compras" },
  { slug: "inventario-restaurante-como-hacer", title: "Como hacer el inventario de tu restaurante sin volverte loco", keyword: "inventario restaurante", category: "compras" },
  { slug: "sistema-peps-gastronomia", title: "Sistema PEPS (primero entra, primero sale) en gastronomia", keyword: "PEPS gastronomia", category: "compras" },
  { slug: "lista-precios-proveedores", title: "Como comparar listas de precios de proveedores gastronomicos", keyword: "lista precios proveedores", category: "compras" },

  // --- PROVEEDORES ---
  { slug: "gestionar-proveedores-gastronomicos", title: "Como gestionar proveedores gastronomicos sin volverte loco", keyword: "gestionar proveedores gastronomicos", category: "proveedores" },
  { slug: "elegir-proveedor-gastronomico", title: "Como elegir al mejor proveedor gastronomico para tu restaurante", keyword: "elegir proveedor gastronomico", category: "proveedores" },
  { slug: "evaluar-proveedores-restaurante", title: "Como evaluar proveedores: criterios clave para restaurantes", keyword: "evaluar proveedores restaurante", category: "proveedores" },
  { slug: "proveedor-unico-vs-varios", title: "Proveedor unico vs varios proveedores: pros y contras", keyword: "proveedor unico varios", category: "proveedores" },
  { slug: "relacion-proveedor-restaurante", title: "Como construir una buena relacion con tus proveedores gastronomicos", keyword: "relacion proveedor restaurante", category: "proveedores" },
  { slug: "digitalizar-pedidos-proveedores", title: "Por que digitalizar los pedidos a proveedores mejora tu operacion", keyword: "digitalizar pedidos proveedores", category: "proveedores" },
  { slug: "catalogo-digital-proveedor", title: "Catalogo digital para proveedores gastronomicos: ventajas y como armarlo", keyword: "catalogo digital proveedor", category: "proveedores" },

  // --- FRANQUICIAS ---
  { slug: "franquicia-gastronomica-control", title: "Como mantener el control de costos en una franquicia gastronomica", keyword: "franquicia gastronomica control costos", category: "franquicias" },
  { slug: "estandarizar-franquicia-gastronomica", title: "Como estandarizar procesos en una franquicia gastronomica", keyword: "estandarizar franquicia gastronomica", category: "franquicias" },
  { slug: "abrir-franquicia-gastronomica", title: "Quiero abrir una franquicia gastronomica: que necesito saber", keyword: "abrir franquicia gastronomica", category: "franquicias" },
  { slug: "control-sucursales-restaurante", title: "Como controlar multiples sucursales de tu restaurante", keyword: "control sucursales restaurante", category: "franquicias" },
  { slug: "listas-precios-franquicia", title: "Gestion de listas de precios en franquicias gastronomicas", keyword: "listas precios franquicia", category: "franquicias" },
  { slug: "reportes-franquicia-gastronomica", title: "Que reportes necesita el master de una franquicia gastronomica", keyword: "reportes franquicia gastronomica", category: "franquicias" },

  // --- IA ---
  { slug: "inteligencia-artificial-restaurantes", title: "Como la inteligencia artificial esta cambiando la gestion de restaurantes", keyword: "inteligencia artificial restaurantes", category: "ia" },
  { slug: "ia-compras-automaticas-restaurante", title: "Compras automaticas con IA: como funciona en un restaurante", keyword: "IA compras automaticas restaurante", category: "ia" },
  { slug: "automatizar-gestion-restaurante", title: "5 tareas de gestion que podes automatizar en tu restaurante hoy", keyword: "automatizar gestion restaurante", category: "ia" },
  { slug: "transformacion-digital-restaurante", title: "Transformacion digital en restaurantes: por donde empezar", keyword: "transformacion digital restaurante", category: "ia" },

  // --- GESTION ---
  { slug: "errores-comunes-restaurantes", title: "10 errores comunes en la gestion de restaurantes y como evitarlos", keyword: "errores gestion restaurante", category: "gestion" },
  { slug: "reducir-desperdicio-alimentos", title: "Como reducir el desperdicio de alimentos en tu restaurante", keyword: "reducir desperdicio alimentos", category: "gestion" },
  { slug: "temporada-alta-restaurante", title: "Como preparar tu restaurante para la temporada alta", keyword: "temporada alta restaurante", category: "gestion" },
  // --- COMPRAS (foco 2026-10) ---
  { slug: "pedidos-whatsapp-proveedores", title: "Pedidos a proveedores por WhatsApp: como ordenarlos sin perder nada", keyword: "pedidos proveedores whatsapp", category: "compras" },
  { slug: "recepcion-mercaderia-restaurante", title: "Como controlar la recepcion de mercaderia en tu restaurante", keyword: "recepcion mercaderia restaurante", category: "compras" },
  { slug: "faltantes-entregas-proveedores", title: "Que hacer cuando el proveedor te entrega de menos", keyword: "faltantes entrega proveedor", category: "compras" },
  { slug: "comparar-precios-insumos", title: "Como comparar precios de insumos entre proveedores sin perder tiempo", keyword: "comparar precios insumos", category: "compras" },
  { slug: "precio-por-unidad-insumos", title: "Precio por kilo, por litro o por unidad: como comparar presentaciones distintas", keyword: "precio por unidad insumos", category: "compras" },
  { slug: "aumentos-precios-proveedores", title: "Como detectar a tiempo los aumentos de precios de tus proveedores", keyword: "aumentos precios proveedores", category: "compras" },
  { slug: "historial-compras-restaurante", title: "Por que llevar el historial de compras de tu restaurante", keyword: "historial compras restaurante", category: "compras" },
  { slug: "pedido-habitual-restaurante", title: "Pedido habitual: como armar tu pedido semanal en minutos", keyword: "pedido semanal restaurante", category: "compras" },
  { slug: "frecuencia-pedidos-proveedores", title: "Cada cuanto pedirle a tus proveedores: diario, semanal o quincenal", keyword: "frecuencia pedidos proveedores", category: "compras" },
  { slug: "presupuesto-compras-restaurante", title: "Como armar un presupuesto mensual de compras para tu restaurante", keyword: "presupuesto compras restaurante", category: "compras" },
  { slug: "bonificaciones-promociones-proveedores", title: "Bonificaciones y promos de proveedores: cuando realmente te conviene", keyword: "bonificaciones proveedores", category: "compras" },
  { slug: "pedido-minimo-proveedor", title: "Pedido minimo del proveedor: como organizar tus compras para cumplirlo", keyword: "pedido minimo proveedor", category: "compras" },
  { slug: "remito-factura-proveedor", title: "Remito y factura: que controlar cuando llega el pedido", keyword: "remito factura proveedor", category: "compras" },
  { slug: "centralizar-compras-restaurante", title: "Por que centralizar todas tus compras en un solo lugar", keyword: "centralizar compras restaurante", category: "compras" },
  { slug: "encargado-compras-restaurante", title: "El encargado de compras en un restaurante: tareas y buenas practicas", keyword: "encargado compras restaurante", category: "compras" },
  { slug: "compras-bar-bebidas", title: "Como organizar las compras de bebidas de un bar", keyword: "compras bebidas bar", category: "compras" },
  { slug: "compras-cafeteria-insumos", title: "Compras en una cafeteria: insumos clave y como pedirlos", keyword: "compras cafeteria insumos", category: "compras" },
  { slug: "compras-centralizadas-cadena", title: "Compras en una cadena gastronomica: centralizar o dar libertad a cada local", keyword: "compras cadena gastronomica", category: "franquicias" },

  // --- PARA DISTRIBUIDORAS (audience: proveedor) ---
  { slug: "distribuidora-pedidos-digitales", title: "Distribuidora gastronomica: como pasar los pedidos de WhatsApp a digital", keyword: "distribuidora pedidos digitales", category: "proveedores", audience: "proveedor" },
  { slug: "listas-precios-por-cliente", title: "Listas de precios por cliente: como manejarlas en una distribuidora", keyword: "listas de precios por cliente", category: "proveedores", audience: "proveedor" },
  { slug: "reparto-distribuidora-gastronomica", title: "Como organizar el reparto de una distribuidora gastronomica", keyword: "reparto distribuidora", category: "proveedores", audience: "proveedor" },
  { slug: "facturar-lo-entregado", title: "Facturar lo que realmente entregaste: el problema de los faltantes", keyword: "facturar lo entregado", category: "proveedores", audience: "proveedor" },
  { slug: "conseguir-clientes-restaurantes", title: "Como conseguir mas restaurantes como clientes para tu distribuidora", keyword: "conseguir clientes restaurantes distribuidora", category: "proveedores", audience: "proveedor" },
  { slug: "stock-distribuidora-pedidos", title: "Stock en una distribuidora: como evitar vender lo que no tenes", keyword: "stock distribuidora", category: "proveedores", audience: "proveedor" },
  { slug: "promociones-distribuidora-restaurantes", title: "Promociones que funcionan para venderle mas a restaurantes", keyword: "promociones distribuidora", category: "proveedores", audience: "proveedor" },
  { slug: "fidelizar-clientes-distribuidora", title: "Como fidelizar a los restaurantes que te compran", keyword: "fidelizar clientes distribuidora", category: "proveedores", audience: "proveedor" },

  // --- INTENCIÓN DE COMPRA, ARGENTINA (24/12/2026, plan "de tráfico a clientes") ---
  // priority: se escriben antes que el resto. Búsquedas sacadas del autocompletado de Google AR.
  { slug: "sistema-distribuidora-alimentos", title: "Sistema para distribuidoras de alimentos: que tiene que resolver antes de pagarlo", keyword: "sistema para distribuidoras de alimentos", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "sistema-distribuidora-bebidas", title: "Sistema para distribuidoras de bebidas: como tomar pedidos de bares y restaurantes sin errores", keyword: "sistema para distribuidoras de bebidas", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "toma-de-pedidos-whatsapp-distribuidora", title: "Toma de pedidos por WhatsApp en una distribuidora: como dejar de copiar mensajes a mano", keyword: "toma de pedidos por whatsapp", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "lista-precios-mayorista", title: "Lista de precios mayorista: como armarla y actualizarla sin mandar PDFs cada semana", keyword: "lista de precios mayorista", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "app-tomar-pedidos-clientes", title: "App para tomar pedidos de clientes: que mirar si vendes a restaurantes", keyword: "app para tomar pedidos de clientes", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "preventista-o-pedido-online", title: "Preventista o pedido online: como toman pedidos las distribuidoras gastronomicas hoy", keyword: "preventa distribuidora", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "cuenta-corriente-restaurantes", title: "Cuenta corriente con restaurantes: como venderles a plazo sin perder plata", keyword: "cuenta corriente clientes distribuidora", category: "proveedores", audience: "proveedor", priority: true },
  { slug: "elegir-sistema-gestion-restaurante", title: "Como elegir un sistema de gestion para tu restaurante en Argentina", keyword: "sistema de gestion para restaurantes", category: "gestion", priority: true },
  { slug: "sistema-caja-vs-sistema-compras", title: "Sistema de caja y sistema de compras: que hace cada uno en tu restaurante", keyword: "software gastronomico argentina", category: "gestion", priority: true },
  { slug: "inflacion-costos-carta-restaurante", title: "Inflacion y carta: cada cuanto actualizar los precios de tu restaurante", keyword: "actualizar precios carta inflacion", category: "costos", priority: true },
];

export default topics;
