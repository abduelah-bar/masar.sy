import { StoreOffice, UserProfile, Vehicle, Driver, BlacklistReport, RentalContract } from "./types";

export const SEED_STORES: StoreOffice[] = [
  {
    id: "store_damascus",
    name: "مكتب دمشق الدولي لتأجير السيارات",
    address: "دمشق، أوتوستراد المزة - بجانب وزارة الاتصالات",
    licenseNo: "CR-2021-99401",
    phone: "011-66554422",
    ownerName: "أحمد رفيق الطرابيشي",
    ownerEmail: "owner.damascus@syriarent.sy",
    status: "active",
    createdAt: "2026-01-15T10:00:00Z"
  },
  {
    id: "store_aleppo",
    name: "مكتب الشهباء لخدمات السفر والتأجير",
    address: "حلب، الجميلية - شارع المكتبات",
    licenseNo: "CR-2022-11425",
    phone: "021-2244112",
    ownerName: "بكري صبحي الحرك",
    ownerEmail: "owner.aleppo@syriarent.sy",
    status: "active",
    createdAt: "2026-02-10T11:30:00Z"
  },
  {
    id: "store_homs",
    name: "مكتب حمص الحديث لخدمات النقل",
    address: "حمص، حي الدبلان - بناء السلام",
    licenseNo: "CR-2026-88019",
    phone: "031-228190",
    ownerName: "غياث عبد الباسط السباعي",
    ownerEmail: "owner.homs@syriarent.sy", // Cleanly reassigned
    status: "pending",
    createdAt: "2026-06-05T12:00:00Z"
  }
];

export const SEED_USERS: UserProfile[] = [
  {
    id: "user_super_admin",
    storeId: null,
    email: "dev.abdulelah1@gmail.com", // Your email now acts as the true Super Admin
    fullName: "المدير العام م. عبد الإله",
    role: "super_admin",
    status: "active",
    createdAt: "2026-06-05T12:00:00Z"
  },
  {
    id: "user_owner_damascus",
    storeId: "store_damascus",
    email: "owner.damascus@syriarent.sy",
    fullName: "أحمد رفيق الطرابيشي",
    role: "owner",
    status: "active",
    createdAt: "2026-01-15T10:00:00Z"
  },
  {
    id: "user_owner_aleppo",
    storeId: "store_aleppo",
    email: "owner.aleppo@syriarent.sy",
    fullName: "بكري صبحي الحرك",
    role: "owner",
    status: "active",
    createdAt: "2026-02-10T11:30:00Z"
  },
  {
    id: "user_owner_homs",
    storeId: "store_homs",
    email: "owner.homs@syriarent.sy", // Set owner of Homs
    fullName: "غياث عبد الباسط السباعي",
    role: "owner",
    status: "pending",
    createdAt: "2026-06-05T12:00:00Z"
  }
];

export const SEED_VEHICLES: Vehicle[] = [
  {
    id: "veh_dam_1",
    storeId: "store_damascus",
    brand: "كيا",
    model: "سيراتو",
    year: 2021,
    plateNumber: "دمشق - 148293",
    pricePerDay: 45,
    currency: "USD",
    fuelLevel: "3/4",
    odometer: 42150,
    status: "available",
    insuranceType: "شامل ذهبي مع حوادث",
    color: "فضي رمادي",
    createdAt: "2026-01-16T12:00:00Z"
  },
  {
    id: "veh_dam_2",
    storeId: "store_damascus",
    brand: "هيونداي",
    model: "إلنترا",
    year: 2022,
    plateNumber: "ريف دمشق - 621948",
    pricePerDay: 50,
    currency: "USD",
    fuelLevel: "Full",
    odometer: 18450,
    status: "rented", // Active contract linked for dashboard live stats
    insuranceType: "ضد الغير مع تأمين زجاج",
    color: "أبيض لؤلؤي",
    createdAt: "2026-01-16T12:30:00Z"
  },
  {
    id: "veh_dam_3",
    storeId: "store_damascus",
    brand: "شيفروليه",
    model: "أوبترا",
    year: 2018,
    plateNumber: "دمشق - 394012",
    pricePerDay: 400000,
    currency: "SYP",
    fuelLevel: "1/2",
    odometer: 112300,
    status: "available",
    insuranceType: "عادي ضد الغير",
    color: "أسود ملكي",
    createdAt: "2026-01-18T10:00:00Z"
  },
  {
    id: "veh_ale_1",
    storeId: "store_aleppo",
    brand: "تويوتا",
    model: "هايلوكس 4x4",
    year: 2020,
    plateNumber: "حلب - 881203",
    pricePerDay: 85,
    currency: "USD",
    fuelLevel: "1/4",
    odometer: 64120,
    status: "available",
    insuranceType: "شامل سوري",
    color: "أبيض",
    createdAt: "2026-02-12T09:00:00Z"
  },
  {
    id: "veh_ale_2",
    storeId: "store_aleppo",
    brand: "مازدا",
    model: "مازدا 3",
    year: 2019,
    plateNumber: "حلب - 451902",
    pricePerDay: 40,
    currency: "EUR",
    fuelLevel: "1/2",
    odometer: 78500,
    status: "available",
    insuranceType: "شامل",
    color: "أحمر داكن",
    createdAt: "2026-02-12T09:30:00Z"
  }
];

export const SEED_DRIVERS: Driver[] = [
  {
    id: "01030045618",
    fullName: "محمد أحمد العلي",
    type: "citizen",
    idNumber: "01030045618",
    nationality: "سوري",
    phone: "+963-933-112233",
    licenseNumber: "DL-55219-DAM",
    createdAt: "2026-01-20T14:00:00Z",
    createdByStoreId: "store_damascus"
  },
  {
    id: "N00921820",
    fullName: "جون ستيفن سميث",
    type: "foreigner",
    idNumber: "N00921820",
    nationality: "بريطاني",
    phone: "+44-7711-223344",
    licenseNumber: "UK-90123-LDN",
    createdAt: "2026-01-22T10:00:00Z",
    createdByStoreId: "store_damascus"
  },
  {
    id: "02050012345",
    fullName: "سامر فؤاد حداد",
    type: "citizen",
    idNumber: "02050012345",
    nationality: "سوري",
    phone: "+963-955-667788",
    licenseNumber: "DL-22910-ALP",
    createdAt: "2026-02-15T09:00:00Z",
    createdByStoreId: "store_aleppo"
  }
];

export const SEED_REPORTS: BlacklistReport[] = [
  {
    id: "rep_1",
    driverId: "02050012345",
    driverName: "سامر فؤاد حداد",
    driverIdNumber: "02050012345",
    reportedByStoreId: "store_aleppo",
    reportedByStoreName: "مكتب الشهباء لخدمات السفر والتأجير",
    incidentDate: "2026-05-12",
    details: "قام الزبون بالتأخر في السداد لمدة 15 يوماً وقام بعمل حادث بالسيارة، وتسبب بإتلاف كبير للصدام الخلفي وادعى عدم قدرته المالية على التعويض، وتهجم لفظياً على موظفي المكتب وغادر دون دفع أي تسوية.",
    status: "active",
    createdAt: "2026-05-13T10:00:00Z"
  }
];

export const SEED_CONTRACTS: RentalContract[] = [
  {
    id: "con_dam_1",
    storeId: "store_damascus",
    vehicleId: "veh_dam_2",
    vehicleDetails: {
      brand: "هيونداي",
      model: "إلنترا",
      plateNumber: "ريف دمشق - 621948"
    },
    driverId: "01030045618",
    driverDetails: {
      fullName: "محمد أحمد العلي",
      phone: "+963-933-112233",
      nationality: "سوري"
    },
    startDate: "2026-06-01",
    startTime: "09:00",
    endDate: "2026-06-10",
    endTime: "18:00",
    numberOfDays: 9,
    pricePerDay: 50,
    pricingCurrency: "USD",
    paymentCurrency: "USD",
    exchangeRate: 1,
    subtotal: 450,
    discount: 50,
    totalAmount: 400,
    securityDeposit: 200,
    securityDepositCurrency: "USD",
    startOdometer: 18000,
    startFuelLevel: "Full",
    paymentMethod: "cash",
    paymentStatus: "paid",
    createdAt: "2026-06-01T08:45:00Z",
    status: "active"
  },
  {
    id: "con_dam_2",
    storeId: "store_damascus",
    vehicleId: "veh_dam_1",
    vehicleDetails: {
      brand: "كيا",
      model: "سيراتو",
      plateNumber: "دمشق - 148293"
    },
    driverId: "N00921820",
    driverDetails: {
      fullName: "جون ستيفن سميث",
      phone: "+44-7711-223344",
      nationality: "بريطاني"
    },
    startDate: "2026-05-20",
    startTime: "10:30",
    endDate: "2026-05-25",
    endTime: "10:30",
    numberOfDays: 5,
    pricePerDay: 45,
    pricingCurrency: "USD",
    paymentCurrency: "EUR",
    exchangeRate: 0.92, // Car in USD, paid in EUR
    subtotal: 207, // (5 * 45) * 0.92
    discount: 10,
    totalAmount: 197,
    securityDeposit: 100,
    securityDepositCurrency: "EUR",
    startOdometer: 41800,
    startFuelLevel: "3/4",
    paymentMethod: "transfer",
    paymentStatus: "paid",
    createdAt: "2026-05-20T10:00:00Z",
    status: "closed",
    returnOdometer: 42150,
    returnFuelLevel: "3/4",
    additionalFees: 0,
    additionalFeesDetails: "إرجاع سليم دون أي تأخير",
    finalRefund: 100,
    closedAt: "2026-05-25T11:00:00Z"
  }
];
