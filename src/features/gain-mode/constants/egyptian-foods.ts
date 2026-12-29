export type QuickFoodCategory = "protein" | "carbs" | "snack";

export interface QuickFoodPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  servingAr: string;
  servingEn: string;
  caloriesKcal: number;
  proteinGrams: number;
  category: QuickFoodCategory;
}

export const EGYPTIAN_QUICK_FOODS: QuickFoodPreset[] = [
  { id: "eggs-3", nameAr: "3 بيضات مسلوقة", nameEn: "3 boiled eggs", servingAr: "3 بيضات", servingEn: "3 eggs", caloriesKcal: 215, proteinGrams: 18, category: "protein" },
  { id: "chicken-150", nameAr: "صدور فراخ مشوية", nameEn: "Grilled chicken breast", servingAr: "150 جم", servingEn: "150 g", caloriesKcal: 245, proteinGrams: 46, category: "protein" },
  { id: "tuna-can", nameAr: "علبة تونة مصفّاة", nameEn: "Drained tuna can", servingAr: "140 جم", servingEn: "140 g", caloriesKcal: 165, proteinGrams: 35, category: "protein" },
  { id: "cottage-cheese", nameAr: "جبنة قريش", nameEn: "Cottage cheese (Qareesh)", servingAr: "150 جم", servingEn: "150 g", caloriesKcal: 145, proteinGrams: 18, category: "protein" },
  { id: "greek-yogurt", nameAr: "زبادي يوناني", nameEn: "Greek yogurt", servingAr: "180 جم", servingEn: "180 g", caloriesKcal: 150, proteinGrams: 16, category: "protein" },
  { id: "whey-scoop", nameAr: "سكوب واي بروتين", nameEn: "Whey protein scoop", servingAr: "1 سكوب", servingEn: "1 scoop", caloriesKcal: 120, proteinGrams: 24, category: "protein" },
  { id: "cooked-rice", nameAr: "رز أبيض مسلوق", nameEn: "Cooked white rice", servingAr: "200 جم", servingEn: "200 g", caloriesKcal: 260, proteinGrams: 5, category: "carbs" },
  { id: "oats-60", nameAr: "شوفان باللبن", nameEn: "Oats with milk", servingAr: "60 جم + كوب", servingEn: "60 g + cup", caloriesKcal: 360, proteinGrams: 16, category: "carbs" },
  { id: "sweet-potato", nameAr: "بطاطا مشوية", nameEn: "Baked sweet potato", servingAr: "200 جم", servingEn: "200 g", caloriesKcal: 180, proteinGrams: 4, category: "carbs" },
  { id: "foul-plate", nameAr: "طبق فول بزيت بسيط", nameEn: "Foul medames plate", servingAr: "150 جم", servingEn: "150 g", caloriesKcal: 220, proteinGrams: 12, category: "carbs" },
  { id: "banana-pb", nameAr: "موزة + معلقة فول سوداني", nameEn: "Banana + peanut butter", servingAr: "موزة + 15 جم", servingEn: "1 banana + 15 g", caloriesKcal: 200, proteinGrams: 5, category: "snack" },
  { id: "dates-nuts", nameAr: "3 تمرات + مكسرات", nameEn: "3 dates + nuts", servingAr: "حفنة صغيرة", servingEn: "Small handful", caloriesKcal: 210, proteinGrams: 4, category: "snack" },
  { id: "gain-shake", nameAr: "شيك زيادة وزن (موز+شوفان+فول سوداني)", nameEn: "Gain shake (banana, oats, PB)", servingAr: "كوب كبير", servingEn: "Large glass", caloriesKcal: 580, proteinGrams: 22, category: "snack" },
  { id: "milk-honey-dates", nameAr: "لبن كامل الدسم + عسل + تمر", nameEn: "Whole milk + honey + dates", servingAr: "كوب + 3 تمرات", servingEn: "1 cup + 3 dates", caloriesKcal: 340, proteinGrams: 11, category: "snack" },
  { id: "peanuts-handful", nameAr: "سوداني / مكسرات محمّصة", nameEn: "Roasted peanuts / mixed nuts", servingAr: "50 جم", servingEn: "50 g", caloriesKcal: 290, proteinGrams: 12, category: "snack" },
  { id: "tahini-dates", nameAr: "تمر بالطحينة / سمسم", nameEn: "Dates with tahini", servingAr: "4 تمرات + معلقة", servingEn: "4 dates + 1 tbsp", caloriesKcal: 280, proteinGrams: 6, category: "snack" },
];
