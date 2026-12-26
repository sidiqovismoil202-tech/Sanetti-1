import type { Product, StoreSettings } from '../types';

export const HERO_IMAGE_URL = '/src/assets/images/sanetti_hero_menswear_1798278562956.jpg';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  cardNumber: '9860 0000 0000 0000',
  cardHolder: 'SANETTI DO‘KONI',
  bankName: 'Uzcard / Humo (Admin panelida yangilang)',
  deliveryNote: "Toshkent shahri bo'ylab 1 kun, viloyatlarga 2–4 kun ichida yetkazib beriladi.",
};

export const STARTER_PRODUCTS: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Sanetti Milano Oksford Ko‘ylak',
    category: 'koylaklar',
    description:
      "100% tabiiy taroq paxtadan tikilgan klassik oksford ko'ylak. Yumshoq yoqa va aniq bichimi tufayli ofis uchun ham, kundalik zamonaviy ko'rinish uchun ham juda qulay.",
    price: 285000,
    active: true,
    isDemo: true,
    colors: [
      {
        id: 'clr_ox_white',
        name: 'Oq',
        hex: '#F3F3F1',
        imageUrl: '/src/assets/images/shirt_white_oxford_1798278564053.jpg',
        imageRef: '',
        sizes: { S: 4, M: 7, L: 8, XL: 5, XXL: 2 },
      },
      {
        id: 'clr_ox_navy',
        name: "To'q ko'k",
        hex: '#1F2A44',
        imageUrl: '/src/assets/images/shirt_navy_linen_1798278563118.jpg',
        imageRef: '',
        sizes: { S: 2, M: 5, L: 6, XL: 4, XXL: 0 },
      },
    ],
  },
  {
    name: 'Sanetti Brera Zig‘ir Ko‘ylak',
    category: 'koylaklar',
    description:
      "Yengil va nafas oladigan tabiiy zig'ir (linen) matodan tayyorlangan ko'ylak. Tabiiy mato issiq kunlarda salqinlik beradi va o'zining boy teksturasini uzoq saqlaydi.",
    price: 320000,
    active: true,
    isDemo: true,
    colors: [
      {
        id: 'clr_br_navy',
        name: "To'q ko'k",
        hex: '#1E293B',
        imageUrl: '/src/assets/images/shirt_navy_linen_1798278563118.jpg',
        imageRef: '',
        sizes: { S: 3, M: 6, L: 5, XL: 3, XXL: 1 },
      },
      {
        id: 'clr_br_olive',
        name: 'Zaytun',
        hex: '#6E735F',
        imageUrl: '/src/assets/images/shirt_olive_cotton_1798278563585.jpg',
        imageRef: '',
        sizes: { S: 0, M: 4, L: 5, XL: 2, XXL: 0 },
      },
    ],
  },
  {
    name: 'Sanetti Torino Paxta Ko‘ylak',
    category: 'koylaklar',
    description:
      "Zich to'qilgan poplin paxta ko'ylak. Yuvgandan keyin ham shaklini yo'qotmaydi, osongina dazmollanadi va minimalistik tugmalari bilan ajralib turadi.",
    price: 265000,
    active: true,
    isDemo: true,
    colors: [
      {
        id: 'clr_tr_olive',
        name: 'Zaytun',
        hex: '#717562',
        imageUrl: '/src/assets/images/shirt_olive_cotton_1798278563585.jpg',
        imageRef: '',
        sizes: { S: 3, M: 5, L: 6, XL: 4, XXL: 2 },
      },
      {
        id: 'clr_tr_white',
        name: 'Oq',
        hex: '#F4F4F2',
        imageUrl: '/src/assets/images/shirt_white_oxford_1798278564053.jpg',
        imageRef: '',
        sizes: { S: 1, M: 3, L: 4, XL: 0, XXL: 0 },
      },
    ],
  },
  {
    name: 'Sanetti Como Minimal Bomber',
    category: 'kurtkalar',
    description:
      "Kuz va bahor mavsumi uchun suv o'tkazmaydigan zich paxta-tvil matodan tikilgan minimalistik bomber kurtka. Sifatli metall zamok va qulay ichki cho'ntaklarga ega.",
    price: 690000,
    active: true,
    isDemo: true,
    colors: [
      {
        id: 'clr_cm_black',
        name: 'Qora',
        hex: '#191A1C',
        imageUrl: '/src/assets/images/jacket_black_bomber_1798278562809.jpg',
        imageRef: '',
        sizes: { S: 2, M: 5, L: 6, XL: 4, XXL: 2 },
      },
      {
        id: 'clr_cm_camel',
        name: 'Qumrang',
        hex: '#A67C52',
        imageUrl: '/src/assets/images/jacket_camel_suede_1798278563031.jpg',
        imageRef: '',
        sizes: { S: 0, M: 3, L: 4, XL: 2, XXL: 0 },
      },
    ],
  },
  {
    name: 'Sanetti Verona Zamsh Kurtka',
    category: 'kurtkalar',
    description:
      "Yumshoq zamsh teksturali klassik yoqali kurtka. Qorong'i shox tugmalar va puxta bichim uni ko'ylak yoki sviter ustidan kiyish uchun mukammal tanlovga aylantiradi.",
    price: 780000,
    active: true,
    isDemo: true,
    colors: [
      {
        id: 'clr_vr_camel',
        name: 'Qumrang',
        hex: '#9E734B',
        imageUrl: '/src/assets/images/jacket_camel_suede_1798278563031.jpg',
        imageRef: '',
        sizes: { S: 2, M: 4, L: 5, XL: 3, XXL: 1 },
      },
      {
        id: 'clr_vr_black',
        name: 'Qora',
        hex: '#1C1D20',
        imageUrl: '/src/assets/images/jacket_black_bomber_1798278562809.jpg',
        imageRef: '',
        sizes: { S: 0, M: 2, L: 3, XL: 1, XXL: 0 },
      },
    ],
  },
];
