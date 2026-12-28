import { PrismaClient, FoodType, SpiceLevel, OrderMode, BillPaymentMethod, DeviceType } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function daysAgo(days: number, hour?: number, minute?: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour ?? randInt(11, 22), minute ?? randInt(0, 59), randInt(0, 59), 0);
  return d;
}

function roundOffCalc(amount: number) {
  const rounded = Math.round(amount);
  return { rounded, roundOff: Math.round((rounded - amount) * 100) / 100 };
}

async function main() {
  const restaurant = await prisma.restaurant.findUnique({ where: { slug: 'demo-cafe' } });
  if (!restaurant) {
    console.error('❌ Restaurant with slug "demo-cafe" not found! Please create it first via /signup.');
    process.exit(1);
  }

  const rid = restaurant.id;
  console.log(`🍽️  Populating 3-month realistic demo data for "${restaurant.name}" (id=${rid}, slug=demo-cafe)...`);

  // 1. Upgrade branding & settings to match the flagship /demo look
  await prisma.restaurant.update({
    where: { id: rid },
    data: {
      name: 'Demo Cafe & Kitchen',
      tagline: 'Wood-Fired Kitchen, Artisanal Coffee & Craft Beverages',
      address: '42 MG Road, Indiranagar, Bengaluru',
      phone: '+91 98765 43210',
      whatsapp: '+919876543210',
      mapsUrl: 'https://maps.google.com/?q=Indiranagar+Bengaluru',
      wifiName: 'DemoCafe_Guest',
      wifiPass: 'FreshBrew@2026',
      coverImage: '/img/demo-cover.jpg',
      logo: null,
      currencySymbol: '₹',
      currencyPosition: 'before',
      taxLabel: '5% GST applicable (2.5% CGST + 2.5% SGST)',
      serviceChargeNote: 'No service charge',
      promoBanner: '✨ Use code WELCOME10 for 10% off your dine-in order today!',
      theme: 'classic',
      primaryColor: '#C83E2B',
      font: 'Plus Jakarta Sans',
      gstPercent: 5.0,
      autoBillEnabled: true,
      gstNumber: '29ABCDE1234F1Z5',
      upiId: 'democafe@okaxis',
      whatsappOrderEnabled: true,
      callWaiterEnabled: true,
      status: 'active',
    },
  });

  // 2. Clean ONLY demo-cafe's previous test data (safe to re-run anytime)
  await prisma.$transaction([
    prisma.billItem.deleteMany({ where: { bill: { restaurantId: rid } } }),
    prisma.bill.deleteMany({ where: { restaurantId: rid } }),
    prisma.orderItem.deleteMany({ where: { order: { restaurantId: rid } } }),
    prisma.order.deleteMany({ where: { restaurantId: rid } }),
    prisma.tableSession.deleteMany({ where: { restaurantId: rid } }),
    prisma.serviceRequest.deleteMany({ where: { restaurantId: rid } }),
    prisma.scanLog.deleteMany({ where: { restaurantId: rid } }),
    prisma.review.deleteMany({ where: { restaurantId: rid } }),
    prisma.coupon.deleteMany({ where: { restaurantId: rid } }),
    prisma.itemAddonGroup.deleteMany({ where: { item: { restaurantId: rid } } }),
    prisma.itemVariant.deleteMany({ where: { item: { restaurantId: rid } } }),
    prisma.item.deleteMany({ where: { restaurantId: rid } }),
    prisma.addon.deleteMany({ where: { group: { restaurantId: rid } } }),
    prisma.addonGroup.deleteMany({ where: { restaurantId: rid } }),
    prisma.category.deleteMany({ where: { restaurantId: rid } }),
    prisma.diningTable.deleteMany({ where: { restaurantId: rid } }),
  ]);

  // 3. Create Add-on Groups
  const dipsGroup = await prisma.addonGroup.create({
    data: {
      restaurantId: rid,
      name: 'Extra Dips & Chutneys',
      minSelect: 0,
      maxSelect: 3,
      addons: {
        create: [
          { name: 'Mint Chutney', price: 25 },
          { name: 'Roasted Garlic Mayo', price: 35 },
          { name: 'Peri-Peri Cheese Dip', price: 45 },
        ],
      },
    },
  });

  const toppingsGroup = await prisma.addonGroup.create({
    data: {
      restaurantId: rid,
      name: 'Extra Toppings',
      minSelect: 0,
      maxSelect: 4,
      addons: {
        create: [
          { name: 'Extra Mozzarella', price: 65 },
          { name: 'Jalapeños', price: 40 },
          { name: 'Roasted Mushrooms', price: 55 },
          { name: 'Truffle Oil Drizzle', price: 80 },
        ],
      },
    },
  });

  // 4. Create 5 Categories with 22 Rich Items
  const catalog: Array<{
    name: string;
    nameAlt: string;
    items: Array<{
      name: string;
      nameAlt?: string;
      desc: string;
      price: number;
      image: string;
      foodType: FoodType;
      spice: SpiceLevel;
      tags: string[];
      soldout?: boolean;
      variants?: Array<{ label: string; price: number }>;
      addonGroupId?: number;
    }>;
  }> = [
    {
      name: 'Starters & Small Plates',
      nameAlt: 'शुरुआती व्यंजन',
      items: [
        {
          name: 'Smoked Paneer Tikka',
          nameAlt: 'स्मोक्ड पनीर टिक्का',
          desc: 'Charcoal-grilled cottage cheese marinated in hung curd, Kashmiri chilli, and kasuri methi.',
          price: 260,
          image: '/img/dish-paneer.jpg',
          foodType: 'veg',
          spice: 'medium',
          tags: ['Bestseller'],
          variants: [{ label: 'Half (4 pcs)', price: 180 }, { label: 'Full (8 pcs)', price: 320 }],
          addonGroupId: dipsGroup.id,
        },
        {
          name: 'Crispy Pepper Chicken',
          nameAlt: 'क्रिस्पी पेपर चिकन',
          desc: 'Wok-tossed chicken bites glazed with cracked black pepper, crispy curry leaves, and roasted garlic.',
          price: 295,
          image: '/img/dish-chicken.jpg',
          foodType: 'nonveg',
          spice: 'hot',
          tags: ['Chef Special'],
          variants: [{ label: 'Half', price: 210 }, { label: 'Full', price: 340 }],
          addonGroupId: dipsGroup.id,
        },
        {
          name: 'Truffle Garlic Bread',
          desc: '48-hour sourdough baked with herb butter, aged parmesan, mozzarella, and a hint of truffle oil.',
          price: 195,
          image: '/img/dish-burrata.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: ['Bestseller'],
          addonGroupId: dipsGroup.id,
        },
        {
          name: 'Tandoori Mushroom Skewers',
          desc: 'Juicy button mushrooms stuffed with spiced paneer and slow-roasted in our clay tandoor.',
          price: 240,
          image: '/img/dish-paneer.jpg',
          foodType: 'veg',
          spice: 'mild',
          tags: [],
          addonGroupId: dipsGroup.id,
        },
        {
          name: 'Loaded Peri-Peri Chicken Fries',
          desc: 'Skin-on golden fries tossed in smoky peri-peri, topped with grilled chicken and cheddar melt.',
          price: 255,
          image: '/img/dish-chicken.jpg',
          foodType: 'nonveg',
          spice: 'medium',
          tags: ['New'],
        },
      ],
    },
    {
      name: 'Wood-Fired Pizzas',
      nameAlt: 'वुड-फायर्ड पिज़्ज़ा',
      items: [
        {
          name: 'Margherita Classica',
          nameAlt: 'मार्गेरीटा क्लासिक',
          desc: 'San Marzano tomato sauce, fresh buffalo mozzarella, sweet basil, and extra virgin olive oil.',
          price: 340,
          image: '/img/dish-margherita.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: ['Bestseller'],
          variants: [{ label: 'Regular (9")', price: 340 }, { label: 'Large (12")', price: 490 }],
          addonGroupId: toppingsGroup.id,
        },
        {
          name: 'Truffle Burrata Pizza',
          desc: 'Creamy burrata ball, roasted wild mushrooms, fresh thyme, and aromatic white truffle drizzle.',
          price: 540,
          image: '/img/dish-burrata.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: ['New'],
          soldout: true,
          addonGroupId: toppingsGroup.id,
        },
        {
          name: 'Smoked Chicken Tikka Pizza',
          desc: 'Charred tandoori chicken, pickled red onions, cilantro pesto, and blistered sourdough crust.',
          price: 420,
          image: '/img/dish-margherita.jpg',
          foodType: 'nonveg',
          spice: 'medium',
          tags: ['Chef Special'],
          variants: [{ label: 'Regular (9")', price: 420 }, { label: 'Large (12")', price: 590 }],
          addonGroupId: toppingsGroup.id,
        },
        {
          name: 'Roasted Veggie Farmhouse',
          desc: 'Charred bell peppers, zucchini, sweet corn, olives, jalapeños, and melted mozzarella.',
          price: 380,
          image: '/img/dish-burrata.jpg',
          foodType: 'veg',
          spice: 'mild',
          tags: [],
          variants: [{ label: 'Regular (9")', price: 380 }, { label: 'Large (12")', price: 520 }],
          addonGroupId: toppingsGroup.id,
        },
      ],
    },
    {
      name: 'Mains & Indian Curries',
      nameAlt: 'मुख्य व्यंजन',
      items: [
        {
          name: 'Old Delhi Butter Chicken',
          nameAlt: 'बटर चिकन',
          desc: 'Velvety tomato-cashew makhani gravy simmered with charred tandoori chicken and white butter.',
          price: 390,
          image: '/img/dish-chicken.jpg',
          foodType: 'nonveg',
          spice: 'mild',
          tags: ['Bestseller'],
          variants: [{ label: 'Half', price: 290 }, { label: 'Full', price: 450 }],
        },
        {
          name: 'Kadhai Paneer Masala',
          desc: 'Cottage cheese tossed with crunchy capsicum, onions, and freshly pounded coriander-chili spice.',
          price: 340,
          image: '/img/dish-paneer.jpg',
          foodType: 'veg',
          spice: 'medium',
          tags: ['Bestseller'],
        },
        {
          name: 'Slow-Cooked Dal Makhani',
          desc: '24-hour slow-simmered black lentils finished with smoked ghee and fresh cream.',
          price: 295,
          image: '/img/dish-paneer.jpg',
          foodType: 'veg',
          spice: 'mild',
          tags: ['Chef Special'],
        },
        {
          name: 'Garlic Butter Naan',
          desc: 'Soft blistered leavened bread brushed with roasted garlic butter and chopped cilantro.',
          price: 75,
          image: '/img/dish-margherita.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: [],
        },
        {
          name: 'Hyderabadi Veg Dum Biryani',
          desc: 'Fragrant saffron basmati layered with caramelized onions, mint, and slow-cooked vegetables.',
          price: 320,
          image: '/img/hero-food.jpg',
          foodType: 'veg',
          spice: 'medium',
          tags: [],
        },
      ],
    },
    {
      name: 'Pastas & Cafe Plates',
      nameAlt: 'पास्ता और कैफ़े',
      items: [
        {
          name: 'Creamy Basil Pesto Penne',
          desc: 'Al dente penne tossed in fresh Genovese basil pesto, pine nuts, cherry tomatoes, and parmesan.',
          price: 330,
          image: '/img/dish-burrata.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: ['Chef Special'],
          addonGroupId: toppingsGroup.id,
        },
        {
          name: 'Arrabbiata Chili Rigatoni',
          desc: 'Fiery San Marzano tomato sauce infused with roasted garlic, chili flakes, and fresh basil.',
          price: 300,
          image: '/img/dish-margherita.jpg',
          foodType: 'veg',
          spice: 'hot',
          tags: [],
        },
        {
          name: 'Crispy Paneer Brioche Burger',
          desc: 'Spiced golden paneer patty, slaw, jalapeño aioli, and pickled gherkins on toasted brioche.',
          price: 270,
          image: '/img/dish-paneer.jpg',
          foodType: 'veg',
          spice: 'medium',
          tags: ['Bestseller'],
        },
        {
          name: 'Smoky Chicken Smash Burger',
          desc: 'Double-seared minced chicken patty, melted cheddar, caramelized onions, and house BBQ sauce.',
          price: 310,
          image: '/img/dish-chicken.jpg',
          foodType: 'nonveg',
          spice: 'mild',
          tags: ['New'],
        },
      ],
    },
    {
      name: 'Beverages & Desserts',
      nameAlt: 'पेय और मिठाई',
      items: [
        {
          name: 'Belgian Dark Chocolate Mousse',
          desc: 'Silky 70% dark chocolate mousse topped with shards of golden sea-salt caramel crisp.',
          price: 210,
          image: '/img/dish-mousse.jpg',
          foodType: 'egg',
          spice: 'none',
          tags: ['Bestseller'],
        },
        {
          name: 'Mint & Ginger Cooler',
          desc: 'Freshly muddled garden mint, cold-pressed ginger, lime juice, and sparkling club soda.',
          price: 140,
          image: '/img/dish-cooler.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: ['Bestseller'],
        },
        {
          name: 'Cold Brew Hazelnut Latte',
          desc: '18-hour house cold brew swirled with roasted hazelnut syrup and chilled oat milk.',
          price: 195,
          image: '/img/dish-cooler.jpg',
          foodType: 'veg',
          spice: 'none',
          tags: ['New'],
        },
        {
          name: 'Classic Espresso Tiramisu',
          desc: 'Savoiardi biscuits soaked in dark espresso, layered with whipped mascarpone and cocoa.',
          price: 245,
          image: '/img/dish-mousse.jpg',
          foodType: 'egg',
          spice: 'none',
          tags: ['Chef Special'],
        },
      ],
    },
  ];

  const createdItems: Array<{ id: number; name: string; price: number }> = [];
  for (let cIdx = 0; cIdx < catalog.length; cIdx++) {
    const cDef = catalog[cIdx];
    const cat = await prisma.category.create({
      data: {
        restaurantId: rid,
        name: cDef.name,
        nameAlt: cDef.nameAlt,
        sortOrder: cIdx,
        isActive: true,
      },
    });

    for (let iIdx = 0; iIdx < cDef.items.length; iIdx++) {
      const iDef = cDef.items[iIdx];
      const item = await prisma.item.create({
        data: {
          restaurantId: rid,
          categoryId: cat.id,
          name: iDef.name,
          nameAlt: iDef.nameAlt || null,
          description: iDef.desc,
          price: iDef.price,
          image: iDef.image,
          foodType: iDef.foodType,
          spiceLevel: iDef.spice,
          tagsJson: iDef.tags,
          isActive: true,
          isSoldout: Boolean(iDef.soldout),
          sortOrder: iIdx,
          ...(iDef.variants
            ? { variants: { create: iDef.variants.map((v, vi) => ({ label: v.label, price: v.price, sortOrder: vi })) } }
            : {}),
          ...(iDef.addonGroupId ? { addonGroups: { create: [{ groupId: iDef.addonGroupId }] } } : {}),
        },
      });
      createdItems.push({ id: item.id, name: item.name, price: Number(item.price) });
    }
  }

  // 5. Create 10 Dining Tables
  const tables = await Promise.all(
    Array.from({ length: 10 }, (_, idx) =>
      prisma.diningTable.create({
        data: {
          restaurantId: rid,
          label: `Table ${idx + 1}`,
          token: crypto.randomBytes(6).toString('hex'),
        },
      })
    )
  );

  // 6. Create 3 Active Coupons
  await prisma.coupon.createMany({
    data: [
      { restaurantId: rid, code: 'WELCOME10', discountType: 'percent', value: 10, minOrder: 300, isActive: true },
      { restaurantId: rid, code: 'FLAT100', discountType: 'flat', value: 100, minOrder: 799, isActive: true },
      { restaurantId: rid, code: 'WEEKEND15', discountType: 'percent', value: 15, minOrder: 1200, isActive: true },
    ],
  });

  // 7. Create 85 Days (~3 Months) of Scan Analytics Logs
  const scanLogsData = [];
  const devices: DeviceType[] = ['mobile', 'mobile', 'mobile', 'mobile', 'tablet', 'desktop'];
  for (let d = 84; d >= 0; d--) {
    const dt = daysAgo(d);
    const isWeekend = dt.getDay() === 0 || dt.getDay() === 5 || dt.getDay() === 6;
    const dailyScans = isWeekend ? randInt(16, 26) : randInt(7, 14);
    for (let s = 0; s < dailyScans; s++) {
      const createdAt = daysAgo(d, randInt(12, 22), randInt(0, 59));
      const tbl = pick(tables);
      scanLogsData.push({
        restaurantId: rid,
        tableId: Math.random() > 0.15 ? tbl.id : null,
        itemId: null,
        event: 'scan' as const,
        device: pick(devices),
        createdAt,
        updatedAt: createdAt,
      });
      // Item views per scan
      const views = randInt(1, 3);
      for (let v = 0; v < views; v++) {
        const it = pick(createdItems);
        scanLogsData.push({
          restaurantId: rid,
          tableId: tbl.id,
          itemId: it.id,
          event: 'item_view' as const,
          device: pick(devices),
          createdAt,
          updatedAt: createdAt,
        });
      }
      if (Math.random() < 0.28) {
        scanLogsData.push({
          restaurantId: rid,
          tableId: tbl.id,
          itemId: null,
          event: 'whatsapp_order' as const,
          device: 'mobile' as const,
          createdAt,
          updatedAt: createdAt,
        });
      }
      if (Math.random() < 0.08) {
        scanLogsData.push({
          restaurantId: rid,
          tableId: tbl.id,
          itemId: null,
          event: 'call_waiter' as const,
          device: 'mobile' as const,
          createdAt,
          updatedAt: createdAt,
        });
      }
    }
  }
  await prisma.scanLog.createMany({ data: scanLogsData });

  // 8. Create ~95 Historical Orders + Paid Bills over last 80 days (including today!)
  const guestNames = ['Aarav', 'Priya', 'Rohan', 'Sneha', 'Kabir', 'Ananya', 'Vikram', 'Meera', 'Arjun', 'Divya', 'Zoya', 'Siddharth'];
  const modes: OrderMode[] = ['dine_in', 'dine_in', 'dine_in', 'takeaway', 'delivery'];
  const payMethods: BillPaymentMethod[] = ['upi', 'upi', 'upi', 'cash', 'card'];
  const couponChoices = [null, null, null, 'WELCOME10', 'FLAT100'];
  let billCounter = 1;

  for (let i = 0; i < 95; i++) {
    const day = i < 6 ? 0 : randInt(1, 80); // Guarantee 6 orders & paid bills TODAY for live KPIs!
    const createdAt = daysAgo(day, randInt(12, 22), randInt(0, 55));
    const mode = pick(modes);
    const tbl = mode === 'dine_in' ? pick(tables) : null;
    const guest = pick(guestNames);
    const chosenItems = Array.from({ length: randInt(2, 5) }, () => ({
      ...pick(createdItems),
      qty: randInt(1, 3),
    }));
    const subtotal = chosenItems.reduce((s, it) => s + it.price * it.qty, 0);
    const coupon = subtotal >= 800 ? pick(couponChoices) : null;
    const discount = coupon === 'WELCOME10' ? Math.round(subtotal * 0.1) : coupon === 'FLAT100' ? 100 : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * 0.05 * 100) / 100;
    const { rounded, roundOff } = roundOffCalc(taxable + tax);

    const session =
      mode === 'dine_in'
        ? await prisma.tableSession.create({
            data: {
              sessionCode: `TAB-2026-D${String(billCounter).padStart(4, '0')}`,
              restaurantId: rid,
              tableId: tbl?.id ?? null,
              tableLabel: tbl?.label ?? 'Table 1',
              status: 'billed',
              openedAt: createdAt,
              closedAt: new Date(createdAt.getTime() + 55 * 60 * 1000),
            },
          })
        : null;

    const order = await prisma.order.create({
      data: {
        orderNo: `ORD-${String(10000 + billCounter)}`,
        restaurantId: rid,
        tableId: tbl?.id ?? null,
        tableSessionId: session?.id ?? null,
        tableLabel: tbl?.label ?? null,
        guestName: guest,
        guestPhone: `+9198${randInt(10000000, 99999999)}`,
        mode,
        status: 'served',
        couponCode: coupon,
        subtotal,
        discount,
        tax,
        total: rounded,
        sentViaWhatsapp: Math.random() > 0.4,
        createdAt,
        updatedAt: createdAt,
        items: {
          create: chosenItems.map((it) => ({
            itemId: it.id,
            name: it.name,
            unitPrice: it.price,
            qty: it.qty,
            lineTotal: it.price * it.qty,
          })),
        },
      },
    });

    await prisma.bill.create({
      data: {
        billNo: `BILL-2026-${String(billCounter).padStart(5, '0')}`,
        restaurantId: rid,
        orderId: session ? null : order.id,
        tableSessionId: session?.id ?? null,
        tableLabel: tbl?.label ?? null,
        guestName: guest,
        guestPhone: order.guestPhone,
        mode,
        couponCode: coupon,
        subtotal,
        discount,
        gstPercent: 5,
        tax,
        roundOff,
        total: rounded,
        status: i === 2 ? 'unpaid' : 'paid', // Leave 1 unpaid bill to demo "UPI Paid / Cash"
        paymentMethod: i === 2 ? null : pick(payMethods),
        paidAt: i === 2 ? null : new Date(createdAt.getTime() + 60 * 60 * 1000),
        createdAt,
        updatedAt: createdAt,
        items: {
          create: chosenItems.map((it) => ({
            name: it.name,
            unitPrice: it.price,
            qty: it.qty,
            lineTotal: it.price * it.qty,
          })),
        },
      },
    });
    billCounter++;
  }

  // 9. Create 2 LIVE Open Running Table Tabs (awesome for client demo!)
  const t4 = tables[3];
  const tab4 = await prisma.tableSession.create({
    data: {
      sessionCode: 'TAB-2026-LIVE4',
      restaurantId: rid,
      tableId: t4.id,
      tableLabel: t4.label,
      status: 'open',
      openedAt: daysAgo(0, new Date().getHours() - 1, 15),
    },
  });

  const byName = (n: string) => createdItems.find((i) => i.name.includes(n)) ?? createdItems[0];
  const cooler = byName('Mint & Ginger');
  const paneer = byName('Smoked Paneer Tikka');
  const chicken = byName('Crispy Pepper Chicken');
  const butter = byName('Butter Chicken');
  const naan = byName('Garlic Butter Naan');
  const margh = byName('Margherita');
  const latte = byName('Hazelnut Latte');
  const garlic = byName('Garlic Bread');
  const penne = byName('Pesto Penne');

  // Round 1, 2, 3 for Table 4 (exact multi-round group dinner demo!)
  const roundsT4 = [
    { no: 'ORD-LIVE-401', status: 'served' as const, items: [{ ...cooler, qty: 4 }] },
    { no: 'ORD-LIVE-402', status: 'served' as const, items: [{ ...paneer, qty: 2 }, { ...chicken, qty: 2 }] },
    { no: 'ORD-LIVE-403', status: 'served' as const, items: [{ ...butter, qty: 2 }, { ...naan, qty: 5 }, { ...margh, qty: 1 }] },
  ];
  for (const r of roundsT4) {
    const sub = r.items.reduce((s, it) => s + it.price * it.qty, 0);
    await prisma.order.create({
      data: {
        orderNo: r.no,
        restaurantId: rid,
        tableId: t4.id,
        tableSessionId: tab4.id,
        tableLabel: t4.label,
        guestName: 'Rohan & Friends',
        mode: 'dine_in',
        status: r.status,
        subtotal: sub,
        discount: 0,
        tax: Math.round(sub * 0.05 * 100) / 100,
        total: Math.round(sub * 1.05),
        items: { create: r.items.map((it) => ({ itemId: it.id, name: it.name, unitPrice: it.price, qty: it.qty, lineTotal: it.price * it.qty })) },
      },
    });
  }

  // Table 7 currently eating (1 round in kitchen!)
  const t7 = tables[6];
  const tab7 = await prisma.tableSession.create({
    data: {
      sessionCode: 'TAB-2026-LIVE7',
      restaurantId: rid,
      tableId: t7.id,
      tableLabel: t7.label,
      status: 'open',
      openedAt: daysAgo(0, new Date().getHours(), 5),
    },
  });
  await prisma.order.create({
    data: {
      orderNo: 'ORD-LIVE-701',
      restaurantId: rid,
      tableId: t7.id,
      tableSessionId: tab7.id,
      tableLabel: t7.label,
      guestName: 'Ananya',
      mode: 'dine_in',
      status: 'served',
      subtotal: latte.price * 2 + garlic.price,
      tax: Math.round((latte.price * 2 + garlic.price) * 0.05),
      total: Math.round((latte.price * 2 + garlic.price) * 1.05),
      items: {
        create: [
          { itemId: latte.id, name: latte.name, unitPrice: latte.price, qty: 2, lineTotal: latte.price * 2 },
          { itemId: garlic.id, name: garlic.name, unitPrice: garlic.price, qty: 1, lineTotal: garlic.price },
        ],
      },
    },
  });
  await prisma.order.create({
    data: {
      orderNo: 'ORD-LIVE-702',
      restaurantId: rid,
      tableId: t7.id,
      tableSessionId: tab7.id,
      tableLabel: t7.label,
      guestName: 'Ananya',
      mode: 'dine_in',
      status: 'preparing',
      subtotal: penne.price,
      tax: Math.round(penne.price * 0.05),
      total: Math.round(penne.price * 1.05),
      items: { create: [{ itemId: penne.id, name: penne.name, unitPrice: penne.price, qty: 1, lineTotal: penne.price }] },
    },
  });

  // 10. Create Live Table Service Alerts
  await prisma.serviceRequest.createMany({
    data: [
      { restaurantId: rid, tableId: t4.id, tableLabel: t4.label, type: 'bill', status: 'open', createdAt: daysAgo(0, new Date().getHours(), Math.max(0, new Date().getMinutes() - 3)) },
      { restaurantId: rid, tableId: tables[1].id, tableLabel: 'Table 2', type: 'water', status: 'open', createdAt: daysAgo(0, new Date().getHours(), Math.max(0, new Date().getMinutes() - 7)) },
      { restaurantId: rid, tableId: t7.id, tableLabel: t7.label, type: 'waiter', status: 'resolved', createdAt: daysAgo(0, new Date().getHours() - 1, 20) },
      { restaurantId: rid, tableId: tables[0].id, tableLabel: 'Table 1', type: 'bill', status: 'resolved', createdAt: daysAgo(1, 21, 10) },
    ],
  });

  // 11. Create 16 Realistic Guest Reviews (4.8★ avg!)
  const reviewSamples = [
    { name: 'Aarav Mehta', rating: 5, comment: 'Wood-fired Margherita and Smoked Paneer Tikka were unreal! Super quick QR ordering too.' },
    { name: 'Priya Nair', rating: 5, comment: 'Loved the ambiance and hazelnut cold brew. Table bill split & UPI QR made checkout effortless.' },
    { name: 'Rohan Sharma', rating: 5, comment: 'Came with 10 friends — ordering multiple rounds on one running table tab was so smooth!' },
    { name: 'Sneha Verma', rating: 4, comment: 'Crispy Pepper Chicken was spicy and awesome. Would love to try the Truffle Burrata next time.' },
    { name: 'Kabir Joshi', rating: 5, comment: 'Best Dal Makhani and Garlic Naan in Indiranagar. Digital menu looks super clean!' },
    { name: 'Ananya Rao', rating: 5, comment: 'Belgian Chocolate Mousse is a must-order! Call waiter & water buttons worked instantly.' },
    { name: 'Vikram Singh', rating: 4, comment: 'Great portion sizes and zero waiting time to browse the menu.' },
    { name: 'Meera Iyer', rating: 5, comment: 'Creamy Pesto Penne tasted super fresh. Definitely coming back this weekend.' },
    { name: 'Arjun Patel', rating: 5, comment: 'Mint & Ginger cooler is refreshing. Coupon WELCOME10 worked right in the cart!' },
    { name: 'Divya Kapoor', rating: 5, comment: 'Cleanest QR menu experience I have used in Bengaluru.' },
    { name: 'Zoya Khan', rating: 4, comment: 'Loved the burgers and fries! Friendly staff and fast service.' },
    { name: 'Siddharth Das', rating: 5, comment: 'Tiramisu + cold brew combo is unbeatable.' },
  ];
  await prisma.review.createMany({
    data: reviewSamples.map((r, i) => ({
      restaurantId: rid,
      guestName: r.name,
      rating: r.rating,
      comment: r.comment,
      createdAt: daysAgo(i * 6 + randInt(0, 3), randInt(13, 22)),
    })),
  });

  console.log('✅ Demo Cafe & Kitchen populated with:');
  console.log(`   - 5 Categories, ${createdItems.length} Dishes (all with real food photos!)`);
  console.log('   - 2 Add-on Groups, 10 Dining Tables, 3 Coupons (WELCOME10, FLAT100, WEEKEND15)');
  console.log(`   - ${scanLogsData.length} Analytics Scan Logs (85 days history)`);
  console.log(`   - 95 Historical Orders + Paid/Unpaid GST Bills`);
  console.log('   - 2 LIVE Open Table Tabs (Table 4 with Bill Requested!, Table 7 in kitchen)');
  console.log('   - 4 Service Alerts & 12 Guest Reviews (avg ~4.8★)');
}

main()
  .catch((err) => {
    console.error('Demo seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
