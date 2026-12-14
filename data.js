// ============================================================================
// Catálogo de Alimentos (valores nutricionales por cada 100 g o 100 ml)
// Fuentes de referencia: SMAE (Sistema Mexicano de Alimentos Equivalentes),
// USDA FoodData Central y etiquetas comerciales (Lala, Santa Clara, Mori-Nu).
// ============================================================================

window.FOOD_CATALOG = [
  // Lácteos
  { id: 'leche_descremada', name: 'Leche descremada', unit: 'ml', cupGrams: 240, kcal: 35, p: 3.4, c: 5.0, g: 0.1, category: 'Lácteos' },
  { id: 'leche_santa_clara_desl', name: 'Leche deslactosada Santa Clara', unit: 'ml', cupGrams: 240, kcal: 46, p: 3.1, c: 4.8, g: 1.6, category: 'Lácteos' },
  { id: 'leche_entera', name: 'Leche entera', unit: 'ml', cupGrams: 240, kcal: 61, p: 3.2, c: 4.8, g: 3.3, category: 'Lácteos' },
  { id: 'leche_almendra', name: 'Leche de almendra sin azúcar', unit: 'ml', cupGrams: 240, kcal: 15, p: 0.6, c: 0.6, g: 1.2, category: 'Lácteos' },
  { id: 'queso_panela', name: 'Queso panela', unit: 'g', pieceGrams: 30, kcal: 256, p: 18.5, c: 2.5, g: 19.0, category: 'Lácteos' },
  { id: 'queso_panela_light', name: 'Queso Panela Lala Light', unit: 'g', pieceGrams: 30, kcal: 185, p: 20.0, c: 3.0, g: 10.0, category: 'Lácteos' },
  { id: 'queso_oaxaca', name: 'Queso oaxaca', unit: 'g', pieceGrams: 30, kcal: 315, p: 23.0, c: 2.0, g: 24.0, category: 'Lácteos' },
  { id: 'queso_oaxaca_lala', name: 'Queso oaxaca LALA', unit: 'g', pieceGrams: 30, kcal: 315, p: 23.0, c: 2.0, g: 24.0, category: 'Lácteos' },
  { id: 'queso_oaxaca_light', name: 'Queso Oaxaca Lala light', unit: 'g', pieceGrams: 30, kcal: 220, p: 25.0, c: 2.5, g: 12.0, category: 'Lácteos' },
  { id: 'queso_oaxaca_bajo_grasa', name: 'Queso oaxaca bajo en grasa', unit: 'g', pieceGrams: 30, kcal: 220, p: 25.0, c: 2.5, g: 12.0, category: 'Lácteos' },
  { id: 'queso_cottage', name: 'Queso cottage bajo en grasa', unit: 'g', cupGrams: 225, kcal: 82, p: 11.0, c: 4.3, g: 2.3, category: 'Lácteos' },
  { id: 'crema_agria_sin_grasa', name: 'Crema agria, sin grasa', unit: 'ml', cupGrams: 230, kcal: 74, p: 3.1, c: 15.6, g: 0.0, category: 'Lácteos' },
  { id: 'yogurt_natural', name: 'Yogurt natural sin azúcar', unit: 'ml', cupGrams: 204, kcal: 61, p: 3.5, c: 4.7, g: 3.3, category: 'Lácteos' },
  { id: 'yogurt_griego', name: 'Yogurt griego natural sin azúcar', unit: 'g', cupGrams: 240, kcal: 59, p: 10.0, c: 3.6, g: 0.4, category: 'Lácteos' },

  // Proteínas / Alimentos de origen animal y vegetal
  { id: 'huevo_frito', name: 'Huevo entero frito', unit: 'g', pieceGrams: 46, kcal: 196, p: 13.6, c: 0.8, g: 14.8, category: 'Proteínas' },
  { id: 'huevo_cocido', name: 'Huevo entero cocido', unit: 'g', pieceGrams: 44, kcal: 155, p: 12.6, c: 1.1, g: 10.6, category: 'Proteínas' },
  { id: 'huevo_fresco', name: 'Huevo entero fresco', unit: 'g', pieceGrams: 50, kcal: 143, p: 12.6, c: 0.7, g: 9.5, category: 'Proteínas' },
  { id: 'clara_huevo', name: 'Clara de huevo', unit: 'g', pieceGrams: 33, kcal: 52, p: 10.9, c: 0.7, g: 0.2, category: 'Proteínas' },
  { id: 'pechuga_empanizada', name: 'Pechuga de pollo empanizada', unit: 'g', kcal: 225, p: 21.0, c: 12.5, g: 10.0, category: 'Proteínas' },
  { id: 'pechuga_asada', name: 'Pechuga de pollo, asada', unit: 'g', kcal: 165, p: 31.0, c: 0.0, g: 3.6, category: 'Proteínas' },
  { id: 'pechuga_pollo', name: 'Pechuga de pollo', unit: 'g', kcal: 165, p: 31.0, c: 0.0, g: 3.6, category: 'Proteínas' },
  { id: 'bistec_res', name: 'Bistec de res', unit: 'g', kcal: 190, p: 26.0, c: 0.0, g: 9.0, category: 'Proteínas' },
  { id: 'carne_res_prom', name: 'Carne de res promedio', unit: 'g', kcal: 190, p: 26.0, c: 0.0, g: 9.0, category: 'Proteínas' },
  { id: 'bistec_sin_grasa', name: 'Bistec de res sin grasa', unit: 'g', kcal: 158, p: 27.0, c: 0.0, g: 5.0, category: 'Proteínas' },
  { id: 'jamon_pavo', name: 'Jamón de pavo', unit: 'g', pieceGrams: 21, kcal: 110, p: 16.5, c: 3.0, g: 3.5, category: 'Proteínas' },
  { id: 'atun_agua', name: 'Atún en agua, drenado', unit: 'ml', kcal: 116, p: 25.5, c: 0.0, g: 0.8, category: 'Proteínas' },
  { id: 'tofu_morinu', name: 'Tofu extra firme mori nu', unit: 'g', kcal: 65, p: 7.5, c: 1.8, g: 3.0, category: 'Proteínas' },
  { id: 'salmon_asado', name: 'Salmón a la plancha', unit: 'g', kcal: 208, p: 20.4, c: 0.0, g: 13.4, category: 'Proteínas' },
  { id: 'proteina_whey', name: 'Proteína whey en polvo', unit: 'g', kcal: 380, p: 78.0, c: 8.0, g: 4.0, category: 'Proteínas' },
  { id: 'frijoles_refritos', name: 'Frijoles negros refritos La Costeña red', unit: 'g', cupGrams: 240, kcal: 105, p: 5.5, c: 15.0, g: 2.5, category: 'Leguminosas' },
  { id: 'frijol_bayo', name: 'Frijol bayo cocido', unit: 'g', cupGrams: 150, kcal: 127, p: 8.7, c: 22.8, g: 0.5, category: 'Leguminosas' },
  { id: 'frijol_negro', name: 'Frijol negro cocido', unit: 'g', cupGrams: 170, kcal: 132, p: 8.9, c: 23.7, g: 0.5, category: 'Leguminosas' },
  { id: 'lentejas_cocidas', name: 'Lentejas cocidas', unit: 'g', cupGrams: 198, kcal: 116, p: 9.0, c: 20.1, g: 0.4, category: 'Leguminosas' },

  // Cereales, panes y granos
  { id: 'tortilla_maiz', name: 'Tortilla de maíz', unit: 'g', pieceGrams: 30, kcal: 218, p: 5.7, c: 44.6, g: 2.9, category: 'Cereales' },
  { id: 'tortilla', name: 'Tortilla', unit: 'g', pieceGrams: 30, kcal: 218, p: 5.7, c: 44.6, g: 2.9, category: 'Cereales' },
  { id: 'tortilla_harina_burrito', name: 'Tortillas de Harina de Trigo Burritos', unit: 'g', pieceGrams: 42, kcal: 306, p: 8.2, c: 51.0, g: 7.5, category: 'Cereales' },
  { id: 'tortilla_nopal', name: 'Tortilla de nopal', unit: 'g', pieceGrams: 30, kcal: 110, p: 3.0, c: 22.0, g: 1.0, category: 'Cereales' },
  { id: 'avena_cruda', name: 'Avena cruda en hojuelas', unit: 'g', cupGrams: 40, kcal: 389, p: 16.9, c: 66.3, g: 6.9, category: 'Cereales' },
  { id: 'amaranto', name: 'Amaranto', unit: 'g', cupGrams: 35, kcal: 371, p: 13.6, c: 65.3, g: 7.0, category: 'Cereales' },
  { id: 'arroz_rojo', name: 'Arroz rojo, cocido', unit: 'g', cupGrams: 160, kcal: 142, p: 2.7, c: 28.0, g: 2.1, category: 'Cereales' },
  { id: 'arroz_blanco', name: 'Arroz blanco cocido', unit: 'g', cupGrams: 160, kcal: 130, p: 2.7, c: 28.2, g: 0.3, category: 'Cereales' },
  { id: 'arroz_integral', name: 'Arroz integral cocido', unit: 'g', cupGrams: 195, kcal: 111, p: 2.6, c: 23.0, g: 0.9, category: 'Cereales' },
  { id: 'pasta_integral', name: 'Pasta integral cocida', unit: 'g', cupGrams: 140, kcal: 124, p: 5.3, c: 26.5, g: 0.5, category: 'Cereales' },
  { id: 'galletas_arroz', name: 'Galletas de arroz', unit: 'g', pieceGrams: 9, kcal: 387, p: 8.2, c: 81.5, g: 2.8, category: 'Cereales' },
  { id: 'pan_centeno', name: 'Pan de centeno', unit: 'g', pieceGrams: 30, kcal: 259, p: 8.5, c: 48.3, g: 3.3, category: 'Cereales' },
  { id: 'pan_caja', name: 'Pan de caja', unit: 'g', pieceGrams: 30, kcal: 266, p: 8.9, c: 49.4, g: 3.3, category: 'Cereales' },
  { id: 'pan_integral', name: 'Pan de caja integral', unit: 'g', pieceGrams: 30, kcal: 247, p: 13.0, c: 41.3, g: 3.4, category: 'Cereales' },
  { id: 'bolillo', name: 'Bolillo', unit: 'g', pieceGrams: 60, kcal: 274, p: 8.8, c: 54.0, g: 2.0, category: 'Cereales' },
  { id: 'bolillo_sin_migajon', name: 'Bolillo sin migajón', unit: 'g', pieceGrams: 60, kcal: 274, p: 8.8, c: 54.0, g: 2.0, category: 'Cereales' },
  { id: 'hotcake', name: 'Hotcake', unit: 'g', pieceGrams: 40, kcal: 227, p: 6.4, c: 28.3, g: 9.7, category: 'Cereales' },
  { id: 'quinoa_cocida', name: 'Quinoa cocida', unit: 'g', cupGrams: 185, kcal: 120, p: 4.4, c: 21.3, g: 1.9, category: 'Cereales' },
  { id: 'papa_cocida', name: 'Papa cocida', unit: 'g', cupGrams: 155, kcal: 87, p: 1.9, c: 20.1, g: 0.1, category: 'Cereales' },

  // Frutas
  { id: 'platano', name: 'Plátano', unit: 'g', cupGrams: 150, pieceGrams: 120, kcal: 89, p: 1.1, c: 22.8, g: 0.3, category: 'Frutas' },
  { id: 'fresas', name: 'Fresas', unit: 'g', cupGrams: 150, pieceGrams: 12, kcal: 32, p: 0.7, c: 7.7, g: 0.3, category: 'Frutas' },
  { id: 'mora_azul', name: 'Mora azul', unit: 'g', cupGrams: 148, kcal: 57, p: 0.7, c: 14.5, g: 0.3, category: 'Frutas' },
  { id: 'melon_casaba', name: 'Melón casaba (blanco)', unit: 'g', cupGrams: 150, kcal: 28, p: 1.1, c: 6.6, g: 0.1, category: 'Frutas' },
  { id: 'manzana', name: 'Manzana', unit: 'g', cupGrams: 125, pieceGrams: 150, kcal: 52, p: 0.3, c: 13.8, g: 0.2, category: 'Frutas' },
  { id: 'papaya', name: 'Papaya picada', unit: 'g', cupGrams: 145, kcal: 43, p: 0.5, c: 10.8, g: 0.3, category: 'Frutas' },
  { id: 'sandia', name: 'Sandía', unit: 'g', cupGrams: 152, kcal: 30, p: 0.6, c: 7.6, g: 0.2, category: 'Frutas' },
  { id: 'mango', name: 'Mango', unit: 'g', cupGrams: 165, kcal: 60, p: 0.8, c: 15.0, g: 0.4, category: 'Frutas' },
  { id: 'jugo_limon', name: 'Jugo de limón', unit: 'ml', kcal: 22, p: 0.4, c: 6.9, g: 0.2, category: 'Frutas' },
  { id: 'jugo_limon_natural', name: 'Jugo de limón natural', unit: 'ml', kcal: 22, p: 0.4, c: 6.9, g: 0.2, category: 'Frutas' },
  { id: 'zumo_limon', name: 'Zumo de limón', unit: 'ml', kcal: 22, p: 0.4, c: 6.9, g: 0.2, category: 'Frutas' },

  // Verduras
  { id: 'salsa_tomate', name: 'Salsa de tomate', unit: 'g', kcal: 29, p: 1.3, c: 6.2, g: 0.2, category: 'Verduras' },
  { id: 'salsa_roja', name: 'Salsa Roja (casera)', unit: 'g', kcal: 32, p: 1.4, c: 6.5, g: 0.3, category: 'Verduras' },
  { id: 'tomate_rojo_jitomate', name: 'Tomate rojo (Jitomate)', unit: 'g', kcal: 18, p: 0.9, c: 3.9, g: 0.2, category: 'Verduras' },
  { id: 'tomate_rojo', name: 'Tomate rojo', unit: 'g', kcal: 18, p: 0.9, c: 3.9, g: 0.2, category: 'Verduras' },
  { id: 'jitomate_guaje', name: 'Jitomate guaje o guajito', unit: 'g', kcal: 18, p: 0.9, c: 3.9, g: 0.2, category: 'Verduras' },
  { id: 'tomate_cherry', name: 'Tomate cherry', unit: 'g', kcal: 18, p: 0.9, c: 3.9, g: 0.2, category: 'Verduras' },
  { id: 'cebolla_morada', name: 'Cebolla morada', unit: 'g', kcal: 40, p: 1.1, c: 9.3, g: 0.1, category: 'Verduras' },
  { id: 'cebolla_morada_reb', name: 'Cebolla morada en rebanadas', unit: 'g', kcal: 40, p: 1.1, c: 9.3, g: 0.1, category: 'Verduras' },
  { id: 'cebolla_blanca', name: 'Cebolla blanca', unit: 'g', kcal: 40, p: 1.1, c: 9.3, g: 0.1, category: 'Verduras' },
  { id: 'cebolla', name: 'Cebolla', unit: 'g', kcal: 40, p: 1.1, c: 9.3, g: 0.1, category: 'Verduras' },
  { id: 'pepino_cascara', name: 'Pepino, con cáscara', unit: 'g', cupGrams: 90, kcal: 15, p: 0.7, c: 3.6, g: 0.1, category: 'Verduras' },
  { id: 'pepino_pelado', name: 'Pepino pelado', unit: 'g', cupGrams: 120, kcal: 12, p: 0.6, c: 2.2, g: 0.1, category: 'Verduras' },
  { id: 'lechuga', name: 'Lechuga', unit: 'g', cupGrams: 45, kcal: 15, p: 1.4, c: 2.9, g: 0.2, category: 'Verduras' },
  { id: 'zanahoria', name: 'Zanahoria', unit: 'g', cupGrams: 80, kcal: 41, p: 0.9, c: 9.6, g: 0.2, category: 'Verduras' },
  { id: 'espinaca', name: 'Espinaca', unit: 'g', cupGrams: 60, kcal: 23, p: 2.9, c: 3.6, g: 0.4, category: 'Verduras' },
  { id: 'rabano', name: 'Rábano', unit: 'g', cupGrams: 120, kcal: 16, p: 0.7, c: 3.4, g: 0.1, category: 'Verduras' },
  { id: 'apio', name: 'Barita de apio', unit: 'g', kcal: 14, p: 0.7, c: 3.0, g: 0.2, category: 'Verduras' },
  { id: 'cilantro', name: 'Cilantro', unit: 'g', kcal: 23, p: 2.1, c: 3.7, g: 0.5, category: 'Verduras' },
  { id: 'chile_serrano', name: 'Chile serrano, crudo', unit: 'g', kcal: 32, p: 1.7, c: 6.7, g: 0.4, category: 'Verduras' },
  { id: 'chile_chipotle', name: 'Chile chipotle enlatado', unit: 'g', kcal: 55, p: 1.5, c: 10.5, g: 0.9, category: 'Verduras' },
  { id: 'nopales', name: 'Nopales cocidos', unit: 'g', cupGrams: 150, kcal: 16, p: 1.3, c: 3.3, g: 0.1, category: 'Verduras' },
  { id: 'brocoli', name: 'Brócoli cocido', unit: 'g', cupGrams: 156, kcal: 35, p: 2.4, c: 7.2, g: 0.4, category: 'Verduras' },
  { id: 'calabacita', name: 'Calabacita cocida', unit: 'g', cupGrams: 180, kcal: 17, p: 1.2, c: 3.1, g: 0.3, category: 'Verduras' },

  // Grasas y semillas
  { id: 'aguacate', name: 'Aguacate', unit: 'g', pieceGrams: 94, kcal: 160, p: 2.0, c: 8.5, g: 14.7, category: 'Grasas' },
  { id: 'aceite_canola', name: 'Aceite de canola', unit: 'ml', kcal: 884, p: 0.0, c: 0.0, g: 100.0, category: 'Grasas' },
  { id: 'aceite_oliva', name: 'Aceite de oliva', unit: 'ml', kcal: 884, p: 0.0, c: 0.0, g: 100.0, category: 'Grasas' },
  { id: 'aceite', name: 'Aceite', unit: 'ml', kcal: 884, p: 0.0, c: 0.0, g: 100.0, category: 'Grasas' },
  { id: 'aceite_aerosol', name: 'Aceite en aerosol', unit: 'ml', kcal: 800, p: 0.0, c: 0.0, g: 90.0, category: 'Grasas' },
  { id: 'mantequilla_cacahuate', name: 'Mantequilla de cacahuate', unit: 'g', kcal: 588, p: 25.1, c: 20.0, g: 50.4, category: 'Grasas' },
  { id: 'crema_cacahuate', name: 'Crema de cacahuate', unit: 'ml', kcal: 588, p: 25.1, c: 20.0, g: 50.4, category: 'Grasas' },
  { id: 'almendras', name: 'Almendras', unit: 'g', kcal: 579, p: 21.2, c: 21.6, g: 49.9, category: 'Grasas' },
  { id: 'nueces', name: 'Nueces', unit: 'g', kcal: 654, p: 15.2, c: 13.7, g: 65.2, category: 'Grasas' },
  { id: 'chia', name: 'Semillas de chía', unit: 'g', kcal: 486, p: 16.5, c: 42.1, g: 30.7, category: 'Grasas' },

  // Azúcares, bebidas y condimentos
  { id: 'azucar_mesa', name: 'Azúcar de mesa', unit: 'g', kcal: 387, p: 0.0, c: 100.0, g: 0.0, category: 'Azúcares' },
  { id: 'azucar', name: 'Azúcar', unit: 'g', kcal: 387, p: 0.0, c: 100.0, g: 0.0, category: 'Azúcares' },
  { id: 'miel', name: 'Miel de abeja', unit: 'g', kcal: 304, p: 0.3, c: 82.4, g: 0.0, category: 'Azúcares' },
  { id: 'nutella', name: 'Nutella', unit: 'g', kcal: 539, p: 6.3, c: 57.5, g: 30.9, category: 'Azúcares' },
  { id: 'stevia', name: 'Stevia (endulzante)', unit: 'g', kcal: 0, p: 0.0, c: 0.0, g: 0.0, category: 'Bebidas y Condimentos' },
  { id: 'agua', name: 'Agua', unit: 'ml', kcal: 0, p: 0.0, c: 0.0, g: 0.0, category: 'Bebidas y Condimentos' },
  { id: 'agua_jamaica', name: 'Agua de jamaica', unit: 'ml', kcal: 2, p: 0.0, c: 0.5, g: 0.0, category: 'Bebidas y Condimentos' },
  { id: 'cafe_polvo', name: 'Café en polvo', unit: 'g', kcal: 241, p: 12.2, c: 41.1, g: 0.5, category: 'Bebidas y Condimentos' },
  { id: 'canela_polvo', name: 'Canela en polvo', unit: 'g', kcal: 247, p: 4.0, c: 80.6, g: 1.2, category: 'Bebidas y Condimentos' },
  { id: 'canela', name: 'Canela', unit: 'g', kcal: 247, p: 4.0, c: 80.6, g: 1.2, category: 'Bebidas y Condimentos' },
  { id: 'mostaza', name: 'Mostaza', unit: 'g', kcal: 66, p: 4.4, c: 5.3, g: 4.0, category: 'Bebidas y Condimentos' },
  { id: 'pimienta_negra', name: 'Pimienta negra (especia)', unit: 'g', kcal: 251, p: 10.4, c: 64.0, g: 3.3, category: 'Bebidas y Condimentos' },
  { id: 'salsa_soya', name: 'Salsa de soya hecha de soya y trigo (shoyu), baja en sodio', unit: 'g', kcal: 53, p: 8.1, c: 4.9, g: 0.6, category: 'Bebidas y Condimentos' },
  { id: 'aderezo_chipotle_casero', name: 'Aderezo de chipotle (casero)', unit: 'ml', cupGrams: 240, kcal: 102, p: 2.8, c: 5.8, g: 7.8, category: 'Recetas / Aderezos' }
];

// Helper interno para construir ingredientes desde el catálogo
function ing(catalogId, amount, measure = '', unitOverride = '') {
  const item = window.FOOD_CATALOG.find(f => f.id === catalogId);
  if (!item) {
    return {
      id: 'ing_' + Math.random().toString(36).slice(2, 9),
      name: catalogId,
      amount,
      unit: unitOverride || 'g',
      measure,
      kcal100: 100,
      p100: 0,
      c100: 0,
      g100: 0
    };
  }
  return {
    id: 'ing_' + Math.random().toString(36).slice(2, 9),
    catalogId: item.id,
    name: item.name,
    amount,
    unit: unitOverride || item.unit,
    baseUnit: item.unit,
    cupGrams: item.cupGrams || (item.unit === 'ml' ? 240 : 150),
    pieceGrams: item.pieceGrams || null,
    measure,
    kcal100: item.kcal,
    p100: item.p,
    c100: item.c,
    g100: item.g
  };
}

function dish(name, icon, ingredients, note = '', opts = {}) {
  return {
    id: 'dish_' + Math.random().toString(36).slice(2, 9),
    name,
    icon,
    enabled: true,
    servings: 1,
    portionMode: opts.portionMode || 'servings',
    consumedAmount: opts.consumedAmount ?? null,
    consumedUnit: opts.consumedUnit || 'ml',
    batchYield: opts.batchYield ?? null,
    note,
    ingredients
  };
}

// ============================================================================
// Los 5 Menús extraídos directamente de C:\Users\DI-IMPLAN\Documents\dieta
// ============================================================================

window.createDefaultMenus = function () {
  return [
    {
      id: 'menu_lun_2_nov',
      shortTitle: 'Menú 1',
      title: 'Menú 1',
      sourcePdf: 'yyxtuwszdyxqvrz_45010495_full.pdf',
      meals: [
        {
          id: 'm1_despertar',
          name: 'Al Despertar',
          time: '08:00 AM',
          dishes: [
            dish('Licuado de plátano con café', '🥤', [
              ing('leche_descremada', 200),
              ing('platano', 120, '1 pieza'),
              ing('amaranto', 20, '0.1 taza'),
              ing('cafe_polvo', 5, '1 cucharadita'),
              ing('canela_polvo', 1, '⅕ cucharadita')
            ])
          ]
        },
        {
          id: 'm1_desayuno',
          name: 'Desayuno',
          time: '10:00 AM',
          dishes: [
            dish('Chilaquiles con huevo', '🍳', [
              ing('salsa_tomate', 70),
              ing('tortilla_maiz', 60, '2 piezas'),
              ing('huevo_frito', 138, '3 piezas'),
              ing('queso_panela', 20, '½ rebanada'),
              ing('crema_agria_sin_grasa', 13, '1 cucharada'),
              ing('cebolla_morada', 10),
              ing('aceite_canola', 5, '1 cucharadita')
            ]),
            dish('Café', '☕', [
              ing('agua', 240, '1 taza'),
              ing('azucar_mesa', 10, '2 ½ cucharaditas')
            ])
          ]
        },
        {
          id: 'm1_comida',
          name: 'Comida',
          time: '03:00 PM',
          dishes: [
            dish('Milanesa de pollo con arroz y ensalada', '🍗', [
              ing('pechuga_empanizada', 160, '5 ⅓ unidades'),
              ing('arroz_rojo', 80, '½ taza'),
              ing('pepino_cascara', 30, '⅓ taza'),
              ing('lechuga', 10, '⅕ taza'),
              ing('zanahoria', 10, '0.1 taza'),
              ing('aceite_oliva', 5, '1 cucharadita')
            ]),
            dish('Tortilla de maíz', '🌽', [
              ing('tortilla', 1, '1 pieza (~30 g)', 'pza')
            ]),
            dish('Agua de jamaica', '🍷', [
              ing('agua_jamaica', 250),
              ing('azucar', 5, '1 cucharadita')
            ]),
            dish('RICE CAKE CON NUTELLA', '🍓', [
              ing('fresas', 36, '3 piezas'),
              ing('galletas_arroz', 9, '1 pieza'),
              ing('nutella', 10, '2 cucharaditas')
            ])
          ]
        },
        {
          id: 'm1_merienda',
          name: 'Merienda',
          time: '07:00 PM',
          dishes: [
            dish('Bowl avena con frutos rojos y plátano', '🥣', [
              ing('leche_santa_clara_desl', 120, '½ taza'),
              ing('platano', 120, '1 pieza'),
              ing('fresas', 100, '8 ⅓ piezas'),
              ing('mora_azul', 27),
              ing('avena_cruda', 20, '½ taza')
            ])
          ]
        },
        {
          id: 'm1_cena',
          name: 'Cena',
          time: '10:00 PM',
          dishes: [
            dish('Club sandwich de pollo', '🥪', [
              ing('pechuga_asada', 120),
              ing('pan_centeno', 60, '2 piezas'),
              ing('queso_panela_light', 30, '1 rebanada'),
              ing('aguacate', 31, '⅓ pieza'),
              ing('tomate_rojo_jitomate', 20, '2 rebanadas'),
              ing('lechuga', 14, '⅓ taza'),
              ing('mostaza', 5)
            ]),
            dish('Agua de jamaica', '🍷', [
              ing('agua_jamaica', 300)
            ])
          ]
        }
      ]
    },
    {
      id: 'menu_mar_3_nov',
      shortTitle: 'Menú 2',
      title: 'Menú 2',
      sourcePdf: 'yyxtuwszdyxqvrz_45014705_full.pdf',
      meals: [
        {
          id: 'm2_despertar',
          name: 'Al Despertar',
          time: '08:00 AM',
          dishes: [
            dish('Licuado de fresa y avena', '🍓', [
              ing('leche_descremada', 240, '1 taza'),
              ing('fresas', 60, '5 piezas'),
              ing('avena_cruda', 10, '¼ taza'),
              ing('stevia', 1, '1 pieza')
            ])
          ]
        },
        {
          id: 'm2_desayuno',
          name: 'Desayuno',
          time: '10:00 AM',
          dishes: [
            dish('Huevo a la mexicana', '🍳', [
              ing('huevo_cocido', 132, '3 piezas'),
              ing('jitomate_guaje', 30),
              ing('cebolla_blanca', 10),
              ing('aceite_oliva', 5, '1 cucharadita'),
              ing('cilantro', 1),
              ing('chile_serrano', 1),
              ing('pimienta_negra', 1, '⅕ cucharadita')
            ]),
            dish('Tortilla de maíz', '🌽', [
              ing('tortilla', 1, '1 pieza (~30 g)', 'pza')
            ]),
            dish('Café', '☕', [
              ing('agua', 240, '1 taza'),
              ing('azucar_mesa', 10, '2 ½ cucharaditas')
            ])
          ]
        },
        {
          id: 'm2_comida',
          name: 'Comida',
          time: '03:00 PM',
          dishes: [
            dish('Ensalada de pollo con aguacate', '🥗', [
              ing('pechuga_pollo', 150),
              ing('aguacate', 31, '⅓ pieza'),
              ing('lechuga', 45, '1 taza'),
              ing('tomate_cherry', 40, '2 piezas')
            ]),
            dish(
              'ADEREZO DE CHIPOTLE',
              '🥣',
              [
                ing('yogurt_natural', 68, '⅓ taza'),
                ing('chile_chipotle', 23),
                ing('aceite_oliva', 5, '1 cucharadita')
              ],
              'Receta base de lote (~96 ml). Ajustado a 30 ml consumidos por comida.',
              { portionMode: 'amount', consumedAmount: 30, consumedUnit: 'ml' }
            ),
            dish('Bolillo', '🥖', [
              ing('bolillo', 1, '1 pieza (~60 g)', 'pza')
            ]),
            dish('Agua de limón', '🍋', [
              ing('agua', 300),
              ing('jugo_limon', 20, '2 piezas'),
              ing('azucar_mesa', 8, '2 cucharaditas')
            ]),
            dish('RICE CAKE CON NUTELLA', '🍓', [
              ing('fresas', 36, '3 piezas'),
              ing('galletas_arroz', 9, '1 pieza'),
              ing('nutella', 10, '2 cucharaditas')
            ])
          ]
        },
        {
          id: 'm2_merienda',
          name: 'Merienda',
          time: '07:00 PM',
          dishes: [
            dish('Bowl avena con frutos rojos y plátano', '🥣', [
              ing('leche_santa_clara_desl', 120, '½ taza'),
              ing('platano', 120, '1 pieza'),
              ing('fresas', 100, '8 ⅓ piezas'),
              ing('mora_azul', 27),
              ing('avena_cruda', 20, '½ taza')
            ])
          ]
        },
        {
          id: 'm2_cena',
          name: 'Cena',
          time: '10:00 PM',
          dishes: [
            dish('Tacos de bistec', '🌮', [
              ing('bistec_res', 120),
              ing('tortilla_maiz', 120, '4 piezas'),
              ing('aceite_canola', 10, '1 cucharadita'),
              ing('cebolla', 5, '1 cucharada'),
              ing('cilantro', 5, '1 cucharada')
            ]),
            dish('Agua de limón', '🍋', [
              ing('agua', 300),
              ing('jugo_limon', 20, '2 piezas'),
              ing('azucar_mesa', 8, '2 cucharaditas')
            ]),
            dish('Pan con mantequilla de cacahuate y plátano', '🍞', [
              ing('pan_caja', 30, '1 pieza'),
              ing('platano', 56, '½ pieza'),
              ing('mantequilla_cacahuate', 11, '1 cucharada')
            ])
          ]
        }
      ]
    },
    {
      id: 'menu_mie_4_nov',
      shortTitle: 'Menú 3',
      title: 'Menú 3',
      sourcePdf: 'yyxtuwszdyxqvrz_45016226_full.pdf',
      meals: [
        {
          id: 'm3_despertar',
          name: 'Al Despertar',
          time: '08:00 AM',
          dishes: [
            dish('Avena con leche y plátano', '🥣', [
              ing('leche_santa_clara_desl', 150, '⅔ taza'),
              ing('platano', 120, '1 pieza'),
              ing('avena_cruda', 40, '1 taza'),
              ing('canela', 1, '1 unidad')
            ], 'Agregar canela en polvo al gusto.')
          ]
        },
        {
          id: 'm3_desayuno',
          name: 'Desayuno',
          time: '10:00 AM',
          dishes: [
            dish('Molletes con queso Oaxaca', '🥖', [
              ing('frijoles_refritos', 38, '1 cucharada'),
              ing('queso_oaxaca_light', 30, '1 rebanada'),
              ing('bolillo_sin_migajon', 60, '1 pieza'),
              ing('cebolla', 10, '2 cucharadas'),
              ing('tomate_rojo', 10, '0.1 pieza'),
              ing('cilantro', 1)
            ]),
            dish('Café', '☕', [
              ing('agua', 240, '1 taza'),
              ing('azucar_mesa', 10, '2 ½ cucharaditas')
            ])
          ]
        },
        {
          id: 'm3_comida',
          name: 'Comida',
          time: '03:00 PM',
          dishes: [
            dish('Carne de res con vegetales', '🥩', [
              ing('carne_res_prom', 150),
              ing('aceite', 5, '1 cucharadita')
            ]),
            dish('Arroz blanco con frijoles negros y queso', '🍚', [
              ing('arroz_blanco', 80, '½ taza'),
              ing('frijol_bayo', 50, '⅓ taza'),
              ing('queso_panela', 40, '1 rebanada'),
              ing('aceite_aerosol', 5)
            ]),
            dish('Tortilla de maíz', '🌽', [
              ing('tortilla', 1, '1 pieza (~30 g)', 'pza')
            ]),
            dish('Ensalada de verduras', '🥗', [
              ing('lechuga', 45, '1 taza'),
              ing('tomate_cherry', 30),
              ing('rabano', 25, '⅕ taza'),
              ing('zanahoria', 20, '¼ taza'),
              ing('jugo_limon_natural', 10, '0.1 taza')
            ]),
            dish('Agua de melón', '🍈', [
              ing('agua', 200),
              ing('melon_casaba', 30, '⅕ taza'),
              ing('stevia', 1, '1 pieza')
            ])
          ]
        },
        {
          id: 'm3_merienda',
          name: 'Merienda',
          time: '07:00 PM',
          dishes: [
            dish('Bowl avena con frutos rojos y plátano', '🥣', [
              ing('leche_santa_clara_desl', 120, '½ taza'),
              ing('platano', 120, '1 pieza'),
              ing('fresas', 100, '8 ⅓ piezas'),
              ing('mora_azul', 27),
              ing('avena_cruda', 20, '½ taza')
            ])
          ]
        },
        {
          id: 'm3_cena',
          name: 'Cena',
          time: '10:00 PM',
          dishes: [
            dish('Quesadilla de queso Oaxaca', '🧀', [
              ing('tortilla_maiz', 120, '4 piezas'),
              ing('queso_oaxaca', 120, '4 rebanadas')
            ]),
            dish('Agua de melón', '🍈', [
              ing('agua', 200),
              ing('melon_casaba', 30, '⅕ taza'),
              ing('stevia', 1, '1 pieza')
            ])
          ]
        }
      ]
    },
    {
      id: 'menu_mie_2_dic',
      shortTitle: 'Menú 4',
      title: 'Menú 4',
      sourcePdf: 'yyxtuwszdyxqvrz_45780775_full.pdf',
      meals: [
        {
          id: 'm4_despertar',
          name: 'Al Despertar',
          time: '08:00 AM',
          dishes: [
            dish('Avena con leche y plátano', '🥣', [
              ing('leche_santa_clara_desl', 150, '⅔ taza'),
              ing('platano', 120, '1 pieza'),
              ing('avena_cruda', 40, '1 taza'),
              ing('canela', 1, '1 unidad')
            ], 'Agregar canela en polvo al gusto.')
          ]
        },
        {
          id: 'm4_desayuno',
          name: 'Desayuno',
          time: '10:00 AM',
          dishes: [
            dish('Quesadilla con espinaca', '🥬', [
              ing('tortilla_maiz', 90, '3 piezas'),
              ing('queso_oaxaca_bajo_grasa', 90, '3 rebanadas'),
              ing('espinaca', 30, '½ taza')
            ]),
            dish('Café', '☕', [
              ing('agua', 240, '1 taza'),
              ing('azucar_mesa', 10, '2 ½ cucharaditas')
            ])
          ]
        },
        {
          id: 'm4_comida',
          name: 'Comida',
          time: '03:00 PM',
          dishes: [
            dish('Arroz chino', '🍚', [
              ing('arroz_blanco', 100, '½ taza'),
              ing('zanahoria', 15, '⅕ taza'),
              ing('queso_panela', 12, '⅓ rebanada'),
              ing('apio', 10, '½ pieza')
            ]),
            dish('Tacos de chorizo de tofu', '🌮', [
              ing('tortilla_maiz', 90, '3 piezas'),
              ing('tofu_morinu', 120, '3 rebanadas'),
              ing('salsa_roja', 13, '1 cucharada'),
              ing('cebolla', 10, '2 cucharadas'),
              ing('salsa_soya', 5, '1 cucharadita'),
              ing('aceite_oliva', 5, '1 cucharadita')
            ]),
            dish('Agua de melón', '🍈', [
              ing('agua', 200),
              ing('melon_casaba', 30, '⅕ taza'),
              ing('stevia', 1, '1 pieza')
            ]),
            dish('Rice cake de crema de cacahuate y plátano', '🍌', [
              ing('platano', 30, '¼ pieza'),
              ing('galletas_arroz', 9, '1 pieza'),
              ing('crema_cacahuate', 10, '2 cucharadas')
            ])
          ]
        },
        {
          id: 'm4_merienda',
          name: 'Merienda',
          time: '07:00 PM',
          dishes: [
            dish('Bowl avena con frutos rojos y plátano', '🥣', [
              ing('leche_santa_clara_desl', 120, '½ taza'),
              ing('platano', 120, '1 pieza'),
              ing('fresas', 100, '8 ⅓ piezas'),
              ing('mora_azul', 27),
              ing('avena_cruda', 20, '½ taza')
            ])
          ]
        },
        {
          id: 'm4_cena',
          name: 'Cena',
          time: '10:00 PM',
          dishes: [
            dish('Omelette a la mexicana con queso oaxaca', '🍳', [
              ing('huevo_fresco', 150, '3 piezas'),
              ing('jamon_pavo', 63, '3 rebanadas'),
              ing('queso_oaxaca_lala', 30, '1 rebanada'),
              ing('tomate_rojo_jitomate', 20, '2 rebanadas'),
              ing('cebolla', 5, '1 cucharada'),
              ing('aceite_aerosol', 2),
              ing('cilantro', 1)
            ]),
            dish('Bolillo', '🥖', [
              ing('bolillo', 1, '1 pieza (~60 g)', 'pza')
            ]),
            dish('Agua de melón', '🍈', [
              ing('agua', 200),
              ing('melon_casaba', 30, '⅕ taza'),
              ing('stevia', 1, '1 pieza')
            ])
          ]
        }
      ]
    },
    {
      id: 'menu_jue_3_dic',
      shortTitle: 'Menú 5',
      title: 'Menú 5',
      sourcePdf: 'yyxtuwszdyxqvrz_45781359_full.pdf',
      meals: [
        {
          id: 'm5_despertar',
          name: 'Al Despertar',
          time: '08:00 AM',
          dishes: [
            dish('Licuado de fresa y avena', '🍓', [
              ing('leche_descremada', 240, '1 taza'),
              ing('fresas', 60, '5 piezas'),
              ing('avena_cruda', 10, '¼ taza'),
              ing('stevia', 1, '1 pieza')
            ])
          ]
        },
        {
          id: 'm5_desayuno',
          name: 'Desayuno',
          time: '10:00 AM',
          dishes: [
            dish('Hotcake con jamón y huevo', '🥞', [
              ing('huevo_frito', 184, '4 piezas'),
              ing('hotcake', 80, '2 piezas'),
              ing('jamon_pavo', 42, '2 rebanadas')
            ]),
            dish('Café', '☕', [
              ing('agua', 240, '1 taza'),
              ing('azucar_mesa', 8, '2 cucharaditas')
            ])
          ]
        },
        {
          id: 'm5_comida',
          name: 'Comida',
          time: '03:00 PM',
          dishes: [
            dish('Bowl de atún con ensalada', '🐟', [
              ing('atun_agua', 90, '1 lata'),
              ing('aguacate', 47, '½ pieza'),
              ing('lechuga', 20, '½ taza'),
              ing('zanahoria', 20, '¼ taza'),
              ing('pepino_pelado', 20, '0.1 taza')
            ]),
            dish(
              'ADEREZO DE CHIPOTLE',
              '🥣',
              [
                ing('yogurt_natural', 68, '⅓ taza'),
                ing('chile_chipotle', 23),
                ing('aceite_oliva', 5, '1 cucharadita')
              ],
              'Receta base de lote (~96 ml). Ajustado a 30 ml consumidos por comida.',
              { portionMode: 'amount', consumedAmount: 30, consumedUnit: 'ml' }
            ),
            dish('Bolillo', '🥖', [
              ing('bolillo', 1, '1 pieza (~60 g)', 'pza')
            ]),
            dish('Agua de limón', '🍋', [
              ing('agua', 300),
              ing('jugo_limon', 20, '2 piezas'),
              ing('azucar_mesa', 8, '2 cucharaditas')
            ]),
            dish('RICE CAKE CON NUTELLA', '🍓', [
              ing('fresas', 36, '3 piezas'),
              ing('galletas_arroz', 9, '1 pieza'),
              ing('nutella', 10, '2 cucharaditas')
            ]),
            dish('Ensalada de atún', '🥗', [
              ing('atun_agua', 90, '1 lata'),
              ing('pasta_integral', 50),
              ing('lechuga', 10, '⅕ taza'),
              ing('cebolla_blanca', 5),
              ing('tomate_rojo', 5),
              ing('zumo_limon', 5)
            ])
          ]
        },
        {
          id: 'm5_merienda',
          name: 'Merienda',
          time: '07:00 PM',
          dishes: [
            dish('Bowl avena con frutos rojos y plátano', '🥣', [
              ing('leche_santa_clara_desl', 120, '½ taza'),
              ing('platano', 120, '1 pieza'),
              ing('fresas', 100, '8 ⅓ piezas'),
              ing('mora_azul', 27),
              ing('avena_cruda', 20, '½ taza')
            ])
          ]
        },
        {
          id: 'm5_cena',
          name: 'Cena',
          time: '10:00 PM',
          dishes: [
            dish('Burrito de carne', '🌯', [
              ing('bistec_sin_grasa', 150, '1 ½ piezas'),
              ing('tortilla_harina_burrito', 84, '2 piezas'),
              ing('pepino_pelado', 30, '⅕ taza'),
              ing('zanahoria', 10, '0.1 taza'),
              ing('cebolla_morada_reb', 10),
              ing('tomate_rojo', 10, '0.1 pieza'),
              ing('aceite_aerosol', 5)
            ]),
            dish('Agua de limón', '🍋', [
              ing('agua', 300),
              ing('jugo_limon', 20, '2 piezas'),
              ing('azucar_mesa', 8, '2 cucharaditas')
            ]),
            dish('Pan con mantequilla de cacahuate y plátano', '🍞', [
              ing('pan_caja', 30, '1 pieza'),
              ing('platano', 56, '½ pieza'),
              ing('mantequilla_cacahuate', 11, '1 cucharada')
            ])
          ]
        }
      ]
    }
  ];
};
