export interface PublicMenuItem {
  id: number;
  categoryId: number;
  name: string;
  nameAlt: string | null;
  description: string | null;
  descriptionAlt: string | null;
  price: number;
  image: string | null;
  foodType: 'veg' | 'nonveg' | 'egg';
  spiceLevel: 'none' | 'mild' | 'medium' | 'hot';
  tags: string[];
  isSoldout: boolean;
  variants: Array<{ id: number; label: string; price: number }>;
  addonGroups: Array<{
    id: number;
    name: string;
    minSelect: number;
    maxSelect: number;
    addons: Array<{ id: number; name: string; price: number }>;
  }>;
}

export interface PublicMenuCategory {
  id: number;
  name: string;
  nameAlt: string | null;
  items: PublicMenuItem[];
}

export interface PublicRestaurant {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  coverImage: string | null;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  mapsUrl: string | null;
  wifiName: string | null;
  wifiPass: string | null;
  currencySymbol: string;
  currencyPosition: 'before' | 'after';
  taxLabel: string | null;
  serviceChargeNote: string | null;
  theme: string;
  primaryColor: string;
  font: string;
  whatsappOrderEnabled: boolean;
  callWaiterEnabled: boolean;
  defaultLang: string;
  noindexEnabled: boolean;
  promoBanner?: string | null;
  gstPercent?: number;
  avgRating?: number | null;
  reviewCount?: number;
}

export const DEMO_RESTAURANT: PublicRestaurant = {
  id: 0,
  name: 'Spice Garden Bistro',
  slug: 'demo',
  logo: null,
  coverImage: '/img/demo-cover.jpg',
  tagline: 'Wood-Fired Kitchen & Craft Beverages · Demo Menu',
  address: '42 MG Road, Indiranagar, Bengaluru',
  phone: '+91 98765 43210',
  whatsapp: '+919876543210',
  mapsUrl: 'https://maps.google.com',
  wifiName: 'SpiceGarden_Guest',
  wifiPass: 'Welcome@2026',
  currencySymbol: '₹',
  currencyPosition: 'before',
  taxLabel: '5% GST applicable on dine-in & takeaway',
  serviceChargeNote: 'No service charge',
  theme: 'classic',
  primaryColor: '#C83E2B',
  font: 'Plus Jakarta Sans',
  whatsappOrderEnabled: true,
  callWaiterEnabled: true,
  defaultLang: 'en',
  noindexEnabled: false,
  promoBanner: '✨ Use code DEMO10 for 10% off your first table order today!',
  gstPercent: 5,
  avgRating: 4.8,
  reviewCount: 142,
};

export const DEMO_CATEGORIES: PublicMenuCategory[] = [
  {
    id: 101,
    name: 'Starters & Small Plates',
    nameAlt: 'शुरुआती व्यंजन',
    items: [
      {
        id: 1001,
        categoryId: 101,
        name: 'Smoked Paneer Tikka',
        nameAlt: 'स्मोक्ड पनीर टिक्का',
        description: 'Charcoal-grilled cottage cheese marinated in hung curd, Kashmiri chilli, and fenugreek.',
        descriptionAlt: 'हंग कर्ड और कश्मीरी मिर्च में मैरीनेट किया तंदूरी पनीर।',
        price: 260,
        image: '/img/dish-paneer.jpg',
        foodType: 'veg',
        spiceLevel: 'medium',
        tags: ['Bestseller'],
        isSoldout: false,
        variants: [
          { id: 1, label: 'Half (4 pcs)', price: 180 },
          { id: 2, label: 'Full (8 pcs)', price: 320 },
        ],
        addonGroups: [
          {
            id: 1,
            name: 'Extra Dips',
            minSelect: 0,
            maxSelect: 2,
            addons: [
              { id: 11, name: 'Mint Chutney', price: 20 },
              { id: 12, name: 'Garlic Mayo', price: 30 },
            ],
          },
        ],
      },
      {
        id: 1002,
        categoryId: 101,
        name: 'Crispy Pepper Chicken',
        nameAlt: 'क्रिस्पी पेपर चिकन',
        description: 'Wok-tossed chicken bites with crushed black pepper, curry leaves, and roasted garlic.',
        descriptionAlt: null,
        price: 295,
        image: '/img/dish-chicken.jpg',
        foodType: 'nonveg',
        spiceLevel: 'hot',
        tags: ['Chef Special'],
        isSoldout: false,
        variants: [],
        addonGroups: [],
      },
    ],
  },
  {
    id: 102,
    name: 'Wood-Fired Pizzas',
    nameAlt: 'वुड-फायर्ड पिज़्ज़ा',
    items: [
      {
        id: 1003,
        categoryId: 102,
        name: 'Margherita Classica',
        nameAlt: 'मार्गेरीटा क्लासिक',
        description: 'San Marzano tomato sauce, fresh buffalo mozzarella, basil leaves, and extra virgin olive oil.',
        descriptionAlt: null,
        price: 340,
        image: '/img/dish-margherita.jpg',
        foodType: 'veg',
        spiceLevel: 'none',
        tags: ['Bestseller'],
        isSoldout: false,
        variants: [
          { id: 3, label: 'Regular (9")', price: 340 },
          { id: 4, label: 'Large (12")', price: 490 },
        ],
        addonGroups: [
          {
            id: 2,
            name: 'Extra Toppings',
            minSelect: 0,
            maxSelect: 3,
            addons: [
              { id: 21, name: 'Extra Mozzarella', price: 60 },
              { id: 22, name: 'Jalapeños', price: 40 },
              { id: 23, name: 'Roasted Mushrooms', price: 50 },
            ],
          },
        ],
      },
      {
        id: 1004,
        categoryId: 102,
        name: 'Truffle Burrata Pizza',
        nameAlt: null,
        description: 'Creamy burrata, wild mushrooms, and white truffle oil on 48-hour sourdough crust.',
        descriptionAlt: null,
        price: 540,
        image: '/img/dish-burrata.jpg',
        foodType: 'veg',
        spiceLevel: 'none',
        tags: ['New'],
        isSoldout: true,
        variants: [],
        addonGroups: [],
      },
    ],
  },
  {
    id: 103,
    name: 'Beverages & Desserts',
    nameAlt: 'पेय और मिठाई',
    items: [
      {
        id: 1005,
        categoryId: 103,
        name: 'Belgian Dark Chocolate Mousse',
        nameAlt: null,
        description: 'Silky 70% dark chocolate mousse topped with sea-salt caramel crisp.',
        descriptionAlt: null,
        price: 210,
        image: '/img/dish-mousse.jpg',
        foodType: 'egg',
        spiceLevel: 'none',
        tags: ['Bestseller'],
        isSoldout: false,
        variants: [],
        addonGroups: [],
      },
      {
        id: 1006,
        categoryId: 103,
        name: 'Mint & Ginger Cooler',
        nameAlt: null,
        description: 'Freshly muddled mint, cold-pressed ginger, lime juice, and sparkling soda.',
        descriptionAlt: null,
        price: 140,
        image: '/img/dish-cooler.jpg',
        foodType: 'veg',
        spiceLevel: 'none',
        tags: [],
        isSoldout: false,
        variants: [],
        addonGroups: [],
      },
    ],
  },
];
