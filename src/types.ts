export type Currency = 'USD' | 'EUR' | 'SYP' | 'TRY';

export interface StoreOffice {
  id: string; // Store ID (e.g. store_xyz)
  name: string; // Commercial name of office
  address: string; // Syrian address (city, street)
  licenseNo: string; // Commercial registry or license number
  phone: string; // Office phone
  ownerName: string; // Full name of the owner
  ownerEmail: string; // Owner email address
  status: 'pending' | 'active' | 'suspended';
  createdAt: string;
}

export type UserRole = 'super_admin' | 'admin' | 'owner' | 'employee';

export interface UserProfile {
  id: string; // Firebase Auth UID
  storeId: string | null; // Multi-tenant link (null for Super Admin)
  email: string;
  fullName: string;
  role: UserRole;
  status: 'pending' | 'active' | 'suspended';
  createdAt: string;
  needsPasswordChange?: boolean; // Forced password change flag
}

export interface Vehicle {
  id: string;
  storeId: string; // Tenant isolator
  brand: string; // e.g. Kia, Hyundai
  model: string; // e.g. Cerato, Avante
  year: number;
  plateNumber: string; // Syrian License plate (e.g. دمشق - 123456)
  pricePerDay: number;
  currency: Currency; // Base pricing currency
  fuelLevel: '1/4' | '1/2' | '3/4' | 'Full';
  odometer: number;
  status: 'available' | 'rented' | 'maintenance';
  insuranceType: string; // e.g. ضد الغير, شامل
  color: string;
  createdAt: string;
}

export interface Driver {
  id: string; // Driver document identifier (usually idNumber)
  fullName: string;
  type: 'citizen' | 'foreigner';
  idNumber: string; // Syrian National ID or Passport Number
  nationality: string; // e.g. سوري, لبناني
  phone: string;
  licenseNumber: string;
  createdAt: string;
  createdByStoreId: string;
}

export interface BlacklistReport {
  id: string;
  driverId: string; // Link to Driver.id
  driverName: string; // Cached for quick search display
  driverIdNumber: string; // National ID or passport number
  reportedByStoreId: string;
  reportedByStoreName: string;
  incidentDate: string;
  details: string; // Incident details (accident, theft, non-payment, etc.)
  status: 'active' | 'resolved';
  createdAt: string;
}

export interface RentalContract {
  id: string;
  storeId: string; // Tenant isolator
  vehicleId: string;
  vehicleDetails: {
    brand: string;
    model: string;
    plateNumber: string;
  };
  driverId: string; // links to Driver.idNumber
  driverDetails: {
    fullName: string;
    phone: string;
    nationality: string;
  };
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endDate: string; // YYYY-MM-DD
  endTime: string; // HH:MM
  numberOfDays: number;
  pricePerDay: number; // Base vehicle rate
  pricingCurrency: Currency; // Base vehicle currency
  
  // Multiple Currency Payment Options
  paymentCurrency: Currency; // Currency in which client actually pays
  exchangeRate: number; // Conversion rate: base currency * exchangeRate = payment currency
  subtotal: number; // Calculated in paymentCurrency (days * pricePerDay * exchangeRate)
  discount: number; // in paymentCurrency
  totalAmount: number; // (subtotal - discount) in paymentCurrency
  
  securityDeposit: number; // Refundable deposit
  securityDepositCurrency: Currency;
  
  startOdometer: number;
  startFuelLevel: '1/4' | '1/2' | '3/4' | 'Full';
  paymentMethod: 'cash' | 'transfer' | 'office_credit';
  paymentStatus: 'paid' | 'partially_paid' | 'unpaid';
  createdAt: string;
  status: 'active' | 'closed';

  // Return & Checkout Details
  returnOdometer?: number;
  returnFuelLevel?: '1/4' | '1/2' | '3/4' | 'Full';
  additionalFees?: number; // Damage, delay, fuel fees in paymentCurrency
  additionalFeesDetails?: string;
  finalRefund?: number; // Calculated refundable amount
  closedAt?: string;
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}
