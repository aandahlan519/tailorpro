import { dateISO, dateTimeISO, shiftDate } from '../lib/format';
import type { Customer, Db, Fabric, Measurements, Order, OrderStatus, Payment, Product } from '../types';

const DB_VERSION = 1;

const WEIGHT = [
  'prd-kemeja',
  'prd-kemeja',
  'prd-kemeja',
  'prd-kemeja',
  'prd-kemeja',
  'prd-dress',
  'prd-dress',
  'prd-dress',
  'prd-dress',
  'prd-hoodie',
  'prd-hoodie',
  'prd-hoodie',
  'prd-kaos',
  'prd-kaos',
  'prd-casual',
  'prd-anak',
];

function measure(index: number): Measurements {
  return {
    dada: 84 + (index % 10),
    pinggang: 68 + (index % 8),
    pinggul: 90 + (index % 9),
    bahu: 36 + (index % 4),
    panjangLengan: 54 + (index % 6),
    panjangBaju: 66 + (index % 7),
  };
}

function products(): Product[] {
  return [
    {
      id: 'prd-kemeja',
      name: 'Kemeja Formal',
      category: 'Atasan',
      description: 'Kemeja kerja slim fit, kerah lancip, jahitan French seam.',
      unitPrice: 185000,
      image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=70',
      tint: '#dbeafe',
      active: true,
    },
    {
      id: 'prd-dress',
      name: 'Dress Wanita',
      category: 'Dress',
      description: 'Dress harian dan kondangan dengan furing tipis.',
      unitPrice: 275000,
      image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=70',
      tint: '#fce7f3',
      active: true,
    },
    {
      id: 'prd-hoodie',
      name: 'Hoodie Premium',
      category: 'Jaket',
      description: 'Jaket hoodie fleece dengan saku kangaroo dan tali serut.',
      unitPrice: 320000,
      image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=70',
      tint: '#e0e7ff',
      active: true,
    },
    {
      id: 'prd-kaos',
      name: 'Kaos Polos',
      category: 'Atasan',
      description: 'Kaos katun combed siap sablon atau bordir kecil.',
      unitPrice: 95000,
      image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=70',
      tint: '#d1fae5',
      active: true,
    },
    {
      id: 'prd-anak',
      name: 'Dress Anak',
      category: 'Anak',
      description: 'Dress anak model pita, jahitan lembut di bagian dalam.',
      unitPrice: 150000,
      image: 'https://images.unsplash.com/photo-1578897367107-2828e351c8a8?auto=format&fit=crop&w=800&q=70',
      tint: '#fef3c7',
      active: true,
    },
    {
      id: 'prd-casual',
      name: 'Kemeja Casual',
      category: 'Atasan',
      description: 'Kemeja santai lengan gulung, bahan katun stretch.',
      unitPrice: 165000,
      image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=70',
      tint: '#cffafe',
      active: true,
    },
  ];
}

function customers(now: Date): Customer[] {
  const people: Array<[string, string, string, string, string]> = [
    ['cus-rina', 'Rina Kartika', '0812-1111-2201', 'rina.kartika@gmail.com', 'Suka fitting sore, kerah tidak terlalu tinggi.'],
    ['cus-budi', 'Budi Santoso', '0813-2222-4410', 'budi.santoso@gmail.com', 'Seragam kantor, ukuran longgar di perut.'],
    ['cus-maya', 'Maya Putri', '0821-3333-1188', 'maya.putri@gmail.com', 'Warna netral, hindari bahan panas.'],
    ['cus-andi', 'Andi Wijaya', '0812-4444-9090', 'andi.wijaya@gmail.com', 'Lengan sedikit lebih panjang.'],
    ['cus-sari', 'Sari Dewi', '0852-5555-1212', 'sari.dewi@gmail.com', 'Dress kondangan, furing wajib.'],
    ['cus-hendra', 'Hendra Gunawan', '0813-6666-3434', 'hendra.gunawan@gmail.com', 'Kaos komunitas, sablon menyusul.'],
    ['cus-lestari', 'Lestari Ayu', '0822-7777-5656', 'lestari.ayu@gmail.com', 'Pinggang kecil, pinggul perlu kelonggaran.'],
    ['cus-fajar', 'Fajar Nugroho', '0812-8888-7878', 'fajar.nugroho@gmail.com', 'Kemeja harian, kancing putih.'],
    ['cus-intan', 'Intan Permata', '0813-9999-2020', 'intan.permata@gmail.com', 'Pesanan anak, pita warna dusty pink.'],
    ['cus-yoga', 'Yoga Pratama', '0857-1212-3030', 'yoga.pratama@gmail.com', 'Hoodie ukuran longgar.'],
    ['cus-dewi', 'Dewi Laksmi', '0812-1313-4040', 'dewi.laksmi@gmail.com', 'Lebih suka diambil di toko.'],
    ['cus-rizky', 'Rizky Maulana', '0821-1414-5050', 'rizky.maulana@gmail.com', 'Catatan: alergi bahan kasar di leher.'],
    ['cus-nadia', 'Nadia Safitri', '0813-1515-6060', 'nadia.safitri@gmail.com', 'Dress kerja, panjang selutut.'],
    ['cus-agus', 'Agus Salim', '0852-1616-7070', 'agus.salim@gmail.com', 'Seragam Jumat, bahan tidak menerawang.'],
    ['cus-putri', 'Putri Ayuningtyas', '0812-1717-8080', 'putri.ayu@gmail.com', 'Minta sample kain sebelum potong.'],
    ['cus-bambang', 'Bambang Sutrisno', '0813-1818-9090', 'bambang.sutrisno@gmail.com', 'Kemeja batik modern, tanpa saku.'],
    ['cus-citra', 'Citra Melati', '0822-1919-1010', 'citra.melati@gmail.com', 'Pelanggan baru, ukuran baru diambil.'],
    ['cus-doni', 'Doni Hartono', '0812-2020-1112', 'doni.hartono@gmail.com', 'Pelanggan baru dari rekomendasi Rina.'],
  ];
  const streets = ['Melati', 'Kenanga', 'Cendana', 'Flamboyan', 'Mawar', 'Teratai'];
  return people.map(([id, name, phone, email, notes], index) => {
    const created =
      id === 'cus-citra' ? -8 : id === 'cus-doni' ? -3 : -210 + index * 9;
    return {
      id,
      name,
      phone,
      email,
      address: `Jl. ${streets[index % streets.length]} No. ${12 + index}, Yogyakarta`,
      notes,
      measurements: measure(index),
      createdAt: dateTimeISO(shiftDate(now, created, 10, 0)),
    };
  });
}

function fabrics(): Fabric[] {
  return [
    { id: 'fab-katun', name: 'Katun Putih', color: 'Putih', stockMeter: 4, minStock: 10, supplier: 'Toko Kain Bringharjo' },
    { id: 'fab-stretch', name: 'Katun Stretch Hitam', color: 'Hitam', stockMeter: 18, minStock: 8, supplier: 'Sumber Tekstil' },
    { id: 'fab-wol', name: 'Wolcrepe Navy', color: 'Navy', stockMeter: 2.5, minStock: 6, supplier: 'Toko Kain Bringharjo' },
    { id: 'fab-terry', name: 'Baby Terry Abu', color: 'Abu', stockMeter: 22, minStock: 8, supplier: 'Fleece House' },
    { id: 'fab-rayon', name: 'Rayon Floral', color: 'Floral', stockMeter: 12, minStock: 6, supplier: 'Sumber Tekstil' },
  ];
}

interface DraftOrder {
  id: string;
  offset: number;
  hour: number;
  minute: number;
  dueOffset: number;
  customerId: string;
  productId: string;
  quantity: number;
  status: OrderStatus;
  modelNotes: string;
  sizeNotes: string;
  pay: number;
}

export function buildEmptyDb(): Db {
  return {
    version: 1,
    users: [],
    customers: [],
    products: [],
    orders: [],
    payments: [],
    expenses: [],
    fabrics: [],
    store: {
      name: 'TailorPro',
      tagline: '',
      phone: '',
      email: '',
      address: '',
    },
    settings: {
      notifications: { newOrder: true, dueSoon: true, lowFabric: true },
    },
    seq: {},
    readNotificationIds: [],
  };
}

export function buildSeed(now = new Date()): Db {
  const catalog = products();
  const price = new Map(catalog.map((item) => [item.id, item.unitPrice]));
  const people = customers(now);
  const oldIds = people.filter((c) => c.id !== 'cus-citra' && c.id !== 'cus-doni').map((c) => c.id);
  const specialCustomer: Record<number, string> = { [-8]: 'cus-citra', [-3]: 'cus-doni' };
  const drafts: DraftOrder[] = [];
  let n = 0;

  for (let offset = -2; offset >= -179; offset -= 1) {
    if (offset === -5 || offset === -6 || offset === -7 || offset === -11) continue;
    const productId = WEIGHT[Math.abs(offset) % WEIGHT.length] ?? 'prd-kemeja';
    const customerId = specialCustomer[offset] ?? oldIds[Math.abs(offset) % oldIds.length] ?? 'cus-rina';
    const status: OrderStatus = offset === -2 ? 'dalam_proses' : 'selesai';
    const unit = price.get(productId) ?? 0;
    const quantity = 1;
    const total = unit * quantity;
    drafts.push({
      id: `ord-h-${Math.abs(offset)}`,
      offset,
      hour: 8 + (n % 8),
      minute: (n * 7) % 60,
      dueOffset: status === 'selesai' ? offset + 5 : -1,
      customerId,
      productId,
      quantity,
      status,
      modelNotes: status === 'dalam_proses' ? 'Masih di tahap jahit badan' : 'Pola standar pelanggan',
      sizeNotes: 'Mengikuti kartu ukuran',
      pay: status === 'selesai' ? total : Math.round((total * 0.5) / 1000) * 1000,
    });
    n += 1;
  }

  const featured: DraftOrder[] = [
    {
      id: 'ord-today-kemeja-extra',
      offset: 0,
      hour: 8,
      minute: 20,
      dueOffset: 4,
      customerId: 'cus-budi',
      productId: 'prd-kemeja',
      quantity: 6,
      status: 'dalam_proses',
      modelNotes: 'Seragam kantor, kerah lancip',
      sizeNotes: 'Longgar 2 cm di perut',
      pay: 860000,
    },
    {
      id: 'ord-today-dress',
      offset: 0,
      hour: 9,
      minute: 5,
      dueOffset: 0,
      customerId: 'cus-sari',
      productId: 'prd-dress',
      quantity: 4,
      status: 'selesai',
      modelNotes: 'Dress kondangan furing',
      sizeNotes: 'Panjang selutut',
      pay: 1100000,
    },
    {
      id: 'ord-today-casual',
      offset: 0,
      hour: 9,
      minute: 35,
      dueOffset: 6,
      customerId: 'cus-andi',
      productId: 'prd-casual',
      quantity: 2,
      status: 'dalam_proses',
      modelNotes: 'Lengan gulung, kancing cokelat',
      sizeNotes: 'Lengan +1,5 cm',
      pay: 150000,
    },
    {
      id: 'ord-today-hoodie',
      offset: 0,
      hour: 10,
      minute: 5,
      dueOffset: 0,
      customerId: 'cus-maya',
      productId: 'prd-hoodie',
      quantity: 2,
      status: 'selesai',
      modelNotes: 'Fleece ukuran longgar',
      sizeNotes: 'Panjang baju +2 cm',
      pay: 640000,
    },
    {
      id: 'ord-today-anak',
      offset: 0,
      hour: 10,
      minute: 40,
      dueOffset: 2,
      customerId: 'cus-intan',
      productId: 'prd-anak',
      quantity: 1,
      status: 'menunggu_kain',
      modelNotes: 'Model pesta pita dusty pink',
      sizeNotes: 'Usia 7 tahun, kartu ukuran anak',
      pay: 0,
    },
    {
      id: 'ord-today-kemeja',
      offset: 0,
      hour: 11,
      minute: 10,
      dueOffset: 5,
      customerId: 'cus-rina',
      productId: 'prd-kemeja',
      quantity: 8,
      status: 'dalam_proses',
      modelNotes: 'Slim fit kerah lancip',
      sizeNotes: 'Mengikuti ukuran tersimpan',
      pay: 1000000,
    },
    {
      id: 'ord-yday-hoodie',
      offset: -1,
      hour: 9,
      minute: 10,
      dueOffset: 2,
      customerId: 'cus-yoga',
      productId: 'prd-hoodie',
      quantity: 4,
      status: 'selesai',
      modelNotes: 'Hoodie komunitas',
      sizeNotes: 'All size L',
      pay: 1200000,
    },
    {
      id: 'ord-yday-kemeja',
      offset: -1,
      hour: 11,
      minute: 0,
      dueOffset: 3,
      customerId: 'cus-agus',
      productId: 'prd-kemeja',
      quantity: 6,
      status: 'selesai',
      modelNotes: 'Kemeja Jumat',
      sizeNotes: 'Bahan tidak menerawang',
      pay: 860000,
    },
    {
      id: 'ord-yday-dress',
      offset: -1,
      hour: 13,
      minute: 20,
      dueOffset: 1,
      customerId: 'cus-nadia',
      productId: 'prd-dress',
      quantity: 4,
      status: 'selesai',
      modelNotes: 'Dress kerja',
      sizeNotes: 'Panjang selutut',
      pay: 700000,
    },
    {
      id: 'ord-yday-casual',
      offset: -1,
      hour: 15,
      minute: 45,
      dueOffset: 4,
      customerId: 'cus-fajar',
      productId: 'prd-casual',
      quantity: 4,
      status: 'selesai',
      modelNotes: 'Kemeja casual harian',
      sizeNotes: 'Kancing putih',
      pay: 500000,
    },
  ];

  drafts.push(...featured);

  const orders: Order[] = [];
  const payments: Payment[] = [];
  for (const draft of drafts) {
    const unitPrice = price.get(draft.productId) ?? 0;
    const when = shiftDate(now, draft.offset, draft.hour, draft.minute);
    const createdAt = dateTimeISO(when);
    const dueDate = dateISO(shiftDate(now, draft.dueOffset, 12, 0));
    orders.push({
      id: draft.id,
      code: '',
      customerId: draft.customerId,
      productId: draft.productId,
      quantity: draft.quantity,
      unitPrice,
      status: draft.status,
      modelNotes: draft.modelNotes,
      sizeNotes: draft.sizeNotes,
      dueDate,
      createdAt,
      completedAt: draft.status === 'selesai' ? createdAt : null,
    });
    if (draft.pay > 0) {
      const total = unitPrice * draft.quantity;
      payments.push({
        id: `pay-${draft.id}`,
        orderId: draft.id,
        date: dateISO(when),
        amount: draft.pay,
        type: draft.pay >= total ? 'pelunasan' : 'dp',
        note: draft.pay >= total ? 'Pelunasan' : 'Uang muka',
      });
    }
  }

  orders.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const seq: Record<string, number> = {};
  for (const order of orders) {
    const year = order.createdAt.slice(0, 4);
    seq[year] = (seq[year] ?? 0) + 1;
    order.code = `PJ-${year}-${String(seq[year]).padStart(4, '0')}`;
  }
  for (const year of Object.keys(seq)) seq[year] = (seq[year] ?? 0) + 1;

  return {
    version: DB_VERSION,
    users: [
      {
        id: 'usr-owner',
        name: 'Ahmad Dahlan',
        email: 'owner@dahlantailor.id',
        role: 'owner',
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=70',
      },
      {
        id: 'usr-kasir',
        name: 'Siti Rahma',
        email: 'kasir@dahlantailor.id',
        role: 'kasir',
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=70',
      },
    ],
    customers: people,
    products: catalog,
    orders,
    payments,
    expenses: [
      { id: 'exp-1', date: dateISO(shiftDate(now, 0, 9, 0)), category: 'Benang & aksesori', description: 'Benang jahit dan kancing putih', amount: 125000 },
      { id: 'exp-2', date: dateISO(shiftDate(now, -4, 9, 0)), category: 'Bahan baku', description: 'Kain katun stretch 20 meter', amount: 760000 },
      { id: 'exp-3', date: dateISO(shiftDate(now, -12, 9, 0)), category: 'Operasional', description: 'Listrik dan air workshop', amount: 350000 },
      { id: 'exp-4', date: dateISO(shiftDate(now, -18, 9, 0)), category: 'Transport', description: 'Antar pesanan selesai', amount: 85000 },
      { id: 'exp-5', date: dateISO(shiftDate(now, -27, 9, 0)), category: 'Bahan baku', description: 'Baby terry abu untuk hoodie', amount: 980000 },
    ],
    fabrics: fabrics(),
    store: {
      name: 'Dahlan Tailor',
      tagline: 'Jahitan Rapi, Nyaman di Hati',
      phone: '0812-3456-7890',
      email: 'halo@dahlantailor.id',
      address: 'Jl. Melati No. 18, Yogyakarta',
    },
    settings: {
      notifications: { newOrder: true, dueSoon: true, lowFabric: true },
    },
    seq,
    readNotificationIds: [],
  };
}

export const DB_KEY = 'tailorpro.db.v1';
