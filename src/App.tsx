import React, { useState, useEffect } from "react";
import { 
  Building2, Car, ShieldAlert, FileText, UserCheck, Plus, Trash2, 
  Search, ShieldCheck, CheckCircle2, AlertTriangle, HelpCircle, 
  XSquare, Sparkles, RefreshCw, KeyRound, LogOut, Check, CreditCard, 
  MapPin, Phone, Mail, Award, Coins, Compass, Camera
} from "lucide-react";
import { 
  db, auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, updatePassword 
} from "./firebase";
import { 
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, 
  onSnapshot, query, where, serverTimestamp, collectionGroup 
} from "firebase/firestore";
import { 
  StoreOffice, UserProfile, Vehicle, Driver, BlacklistReport, RentalContract, Currency 
} from "./types";
import { 
  SEED_STORES, SEED_USERS, SEED_VEHICLES, SEED_DRIVERS, SEED_REPORTS, SEED_CONTRACTS 
} from "./data";
import ScannerModal from "./components/ScannerModal";

// Local storage state keys for robustness/offline backup
const L_STORES = "syria_saas_stores";
const L_USERS = "syria_saas_users";
const L_VEHICLES = "syria_saas_vehicles";
const L_DRIVERS = "syria_saas_drivers";
const L_REPORTS = "syria_saas_reports";
const L_CONTRACTS = "syria_saas_contracts";

type Confirmation = {
  isOpen: boolean;
  message: string;
  onConfirm: () => void;
} | null;

let appSetConfirmation: React.Dispatch<React.SetStateAction<Confirmation>> | null = null;
export const confirmState = {
  set: (val: Confirmation) => appSetConfirmation?.(val)
};

const getCurrencyArabic = (cur: string): string => {
  if (cur === "USD") return "دولار أمريكي";
  if (cur === "EUR") return "يورو";
  if (cur === "SYP") return "ليرة سورية";
  if (cur === "TRY") return "ليرة تركية";
  return cur;
};

const getFuelArabic = (level: string): string => {
  if (level === "Full" || level === "full") return "خزان ممتلئ بالكامل";
  if (level === "3/4") return "نحو ثلاثة أرباع (٣/٤)";
  if (level === "1/2") return "نصف خزان (١/٢)";
  if (level === "1/4") return "ربع خزان (١/٤)";
  return level;
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function App() {
  // Database status
  const [isDbOnline, setIsDbOnline] = useState(false);
  const [seedingLoading, setSeedingLoading] = useState(false);

  // States initialized from fallback or actual local storage
  const [stores, setStores] = useState<StoreOffice[]>(() => {
    const saved = localStorage.getItem(L_STORES);
    return saved ? JSON.parse(saved) : SEED_STORES;
  });

  const [users, setUsers] = useState<UserProfile[]>(() => {
    const saved = localStorage.getItem(L_USERS);
    return saved ? JSON.parse(saved) : SEED_USERS;
  });
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => {
    const saved = localStorage.getItem(L_VEHICLES);
    return saved ? JSON.parse(saved) : SEED_VEHICLES;
  });
  const [drivers, setDrivers] = useState<Driver[]>(() => {
    const saved = localStorage.getItem(L_DRIVERS);
    return saved ? JSON.parse(saved) : SEED_DRIVERS;
  });
  const [reports, setReports] = useState<BlacklistReport[]>(() => {
    const saved = localStorage.getItem(L_REPORTS);
    return saved ? JSON.parse(saved) : SEED_REPORTS;
  });
  const [contracts, setContracts] = useState<RentalContract[]>(() => {
    const saved = localStorage.getItem(L_CONTRACTS);
    return saved ? JSON.parse(saved) : SEED_CONTRACTS;
  });

  // Current session under our simulation and actual auth
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  
  const [confirmation, setConfirmation] = useState<Confirmation>(null);

  useEffect(() => {
    appSetConfirmation = setConfirmation;
  }, [setConfirmation]);

  // Is this using emulator or actual live db?
  const [useEmulator, setUseEmulator] = useState(false);

  // Listen to Auth State Changes
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setIsDbOnline(true);
        setUseEmulator(false);
        try {
          // Absolute system guarantee for dev.abdulelah1@gmail.com to be the Super Admin
          if (firebaseUser.email === "dev.abdulelah1@gmail.com") {
            const superAdminProfile: UserProfile = {
              id: firebaseUser.uid,
              storeId: null,
              email: "dev.abdulelah1@gmail.com",
              fullName: "المدير العام م. عبد الإله",
              role: "super_admin",
              status: "active",
              createdAt: "2026-06-05T12:00:00Z"
            };
            setCurrentUser(superAdminProfile);
            return;
          }

          // Get profile from Firestore
          const userDocRef = doc(db, "users", firebaseUser.uid);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            const profileData = userSnap.data() as UserProfile;
            
            // Align ID if old seeding ID was different
            if (profileData.id !== firebaseUser.uid) {
              const alignedProfile = { ...profileData, id: firebaseUser.uid };
              await setDoc(doc(db, "users", firebaseUser.uid), alignedProfile);
              setCurrentUser(alignedProfile);
            } else {
              setCurrentUser(profileData);
            }
          } else {
            // No profile doc in Firestore yet, create one
            const profile: UserProfile = {
              id: firebaseUser.uid,
              storeId: null,
              email: firebaseUser.email || "",
              fullName: firebaseUser.displayName || "شريك جديد",
              role: firebaseUser.email === "dev.abdulelah1@gmail.com" ? "super_admin" : "owner",
              status: firebaseUser.email === "dev.abdulelah1@gmail.com" ? "active" : "pending",
              createdAt: new Date().toISOString()
            };
            await setDoc(doc(db, "users", firebaseUser.uid), profile);
            setCurrentUser(profile);
          }
        } catch (err) {
          console.error("Error retrieving user profile on auth change:", err);
          // Fallback to memory
          const found = SEED_USERS.find(u => u.email === firebaseUser.email);
          if (found) setCurrentUser(found);
        }
      } else {
        if (!useEmulator) {
          setCurrentUser(null);
        }
      }
    });

    return () => unsubAuth();
  }, [useEmulator]);

  // Synchronize memory to LocalStorage (Offline support)
  useEffect(() => {
    localStorage.setItem(L_STORES, JSON.stringify(stores));
    localStorage.setItem(L_USERS, JSON.stringify(users));
    localStorage.setItem(L_VEHICLES, JSON.stringify(vehicles));
    localStorage.setItem(L_DRIVERS, JSON.stringify(drivers));
    localStorage.setItem(L_REPORTS, JSON.stringify(reports));
    localStorage.setItem(L_CONTRACTS, JSON.stringify(contracts));
  }, [stores, users, vehicles, drivers, reports, contracts]);

  // Try connecting or listening to Firestore
  useEffect(() => {
    if (useEmulator) {
      setIsDbOnline(false);
      return;
    }

    setIsDbOnline(true);

    if (!currentUser) {
      // Data Fetching: Only attach onSnapshot listeners if auth is ready and user is authenticated
      return;
    }

    try {
      // Setup live onSnapshot listeners for collections to synchronize real-time
      const unsubStores = onSnapshot(collection(db, "stores"), (snapshot) => {
        const list: StoreOffice[] = [];
        snapshot.forEach((d) => list.push(d.data() as StoreOffice));
        if (list.length > 0) setStores(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, "stores");
      });

      const unsubUsers = onSnapshot(collection(db, "users"), (snapshot) => {
        const list: UserProfile[] = [];
        snapshot.forEach((d) => list.push(d.data() as UserProfile));
        if (list.length > 0) setUsers(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, "users");
      });

      const unsubDrivers = onSnapshot(collection(db, "drivers"), (snapshot) => {
        const list: Driver[] = [];
        snapshot.forEach((d) => list.push(d.data() as Driver));
        if (list.length > 0) setDrivers(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, "drivers");
      });

      const unsubReports = onSnapshot(collection(db, "reports"), (snapshot) => {
        const list: BlacklistReport[] = [];
        snapshot.forEach((d) => list.push(d.data() as BlacklistReport));
        if (list.length > 0) setReports(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, "reports");
      });

      const unsubVehicles = onSnapshot(collectionGroup(db, "vehicles"), (snapshot) => {
        const list: Vehicle[] = [];
        snapshot.forEach((d) => list.push(d.data() as Vehicle));
        if (list.length > 0) setVehicles(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, "vehiclesGroup");
      });

      const unsubContracts = onSnapshot(collectionGroup(db, "contracts"), (snapshot) => {
        const list: RentalContract[] = [];
        snapshot.forEach((d) => list.push(d.data() as RentalContract));
        if (list.length > 0) setContracts(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, "contractsGroup");
      });

      return () => {
        unsubStores();
        unsubUsers();
        unsubDrivers();
        unsubReports();
        unsubVehicles();
        unsubContracts();
      };
    } catch (err) {
      console.warn("Firestore connection is not fully configured yet. Running in offline/emulator mode.", err);
      setIsDbOnline(false);
    }
  }, [useEmulator, currentUser]);

  // Core seeding helper to set up Firestore database
  const handleSeedDatabaseCloud = async () => {
    setSeedingLoading(true);
    try {
      // Seeding stores
      for (const st of SEED_STORES) {
        try {
          await setDoc(doc(db, "stores", st.id), st);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `stores/${st.id}`);
        }
      }
      // Seeding users
      for (const us of SEED_USERS) {
        try {
          await setDoc(doc(db, "users", us.id), us);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${us.id}`);
        }
      }
      // Seeding vehicles
      for (const ve of SEED_VEHICLES) {
        try {
          await setDoc(doc(db, "stores", ve.storeId, "vehicles", ve.id), ve);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `stores/${ve.storeId}/vehicles/${ve.id}`);
        }
      }
      // Seeding drivers
      for (const dr of SEED_DRIVERS) {
        try {
          await setDoc(doc(db, "drivers", dr.id), dr);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `drivers/${dr.id}`);
        }
      }
      // Seeding reports
      for (const rp of SEED_REPORTS) {
        try {
          await setDoc(doc(db, "reports", rp.id), rp);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `reports/${rp.id}`);
        }
      }
      // Seeding contracts
      for (const co of SEED_CONTRACTS) {
        try {
          await setDoc(doc(db, "stores", co.storeId, "contracts", co.id), co);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `stores/${co.storeId}/contracts/${co.id}`);
        }
      }
      alert("تمت تهيئة ورفع البيانات النموذجية إلى الفايربيس بنجاح!");
      setUseEmulator(false);
    } catch (e: any) {
      console.error(e);
      alert(`عذراً، فشل الهبوط السحابي التلقائي. يرجى المتابعة بوضع المحاكاة المدمج. الخطأ: ${e.message}`);
    } finally {
      setSeedingLoading(false);
    }
  };

  // Helper for quick emulator switching
  const handleEmulatorSwitch = (role: 'super_admin' | 'owner_damascus' | 'owner_aleppo' | 'owner_homs_pending' | 'new_signup') => {
    if (role === 'super_admin') {
      setCurrentUser({
        id: "super_admin_user",
        storeId: null,
        email: "dev.abdulelah1@gmail.com",
        fullName: "الإدارة العامة م. عبد الإله",
        role: "super_admin",
        status: "active",
        createdAt: "2026-06-05T22:52:59Z"
      });
    } else if (role === 'owner_damascus') {
      setCurrentUser({
        id: "user_owner_damascus",
        storeId: "store_damascus",
        email: "owner.damascus@syriarent.sy",
        fullName: "أحمد رفيق الطرابيشي",
        role: "owner",
        status: "active",
        createdAt: "2026-01-15T10:00:00Z"
      });
    } else if (role === 'owner_aleppo') {
      setCurrentUser({
        id: "user_owner_aleppo",
        storeId: "store_aleppo",
        email: "owner.aleppo@syriarent.sy",
        fullName: "بكري صبحي الحرك",
        role: "owner",
        status: "active",
        createdAt: "2026-02-10T11:30:00Z"
      });
    } else if (role === 'owner_homs_pending') {
      setCurrentUser({
        id: "user_owner_homs",
        storeId: "store_homs",
        email: "owner.homs@syriarent.sy",
        fullName: "غياث عبد الباسط السباعي",
        role: "owner",
        status: "pending",
        createdAt: "2026-06-05T12:00:00Z"
      });
    } else {
      setCurrentUser(null); // Register Screen
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-right antialiased" dir="rtl">
      
      {/* 1. Header & Quick Emulation Bar */}
      <header className="bg-slate-900 text-white shadow-md sticky top-0 z-40">

 
        <div className="max-w-7xl mx-auto px-4 py-1 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 p-2.5 rounded-xl text-white">
              <Car className="w-8 h-8" />
            </div>
            <div className="text-right">
              <h1 className="font-extrabold text-xl tracking-tight flex items-center gap-2 text-white font-sans">
                مسار <span className="text-emerald-400 text-xs bg-slate-800 px-2 py-0.5 rounded font-normal">المنصة الوطنية الموحدة لتأجير السيارات</span>
              </h1>
              <p className="text-slate-400 text-xs mt-0.5">نظام مسار السحابي لإدارة المركبات لشركات قطاع التأجير في سوريا</p>
            </div>
          </div>
 
          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden md:flex flex-col text-right items-end">
              {currentUser ? (
                <>
                  <span className="text-slate-200 text-sm font-semibold">{currentUser.fullName}</span>
                  <span className="text-emerald-400 text-xs flex items-center gap-1.5 mt-0.5">
                    {currentUser.role === 'super_admin' ? (
                      <span className="bg-emerald-950/80 text-emerald-350 font-bold px-2 py-0.5 rounded text-[10px]">مركز الإدارة العامة والرقابة الوطنية</span>
                    ) : (
                      <>
                        مكتب مرخص: {stores.find(s => s.id === currentUser.storeId)?.name || currentUser.storeId}
                        {currentUser.status === 'active' ? (
                          <span className="bg-emerald-950 text-emerald-400 text-[9px] font-bold px-1.5 py-0.5 rounded">مصرّح بالوصول</span>
                        ) : (
                          <span className="bg-amber-950 text-amber-400 text-[9px] font-bold px-1.5 py-0.5 rounded">معلق غير مفعل بعد</span>
                        )}
                      </>
                    )}
                  </span>
                </>
              ) : null}
            </div>

            {/* Logout button */}
            {currentUser && (
              <button
                onClick={async () => {
                  try {
                    await signOut(auth);
                    setCurrentUser(null);
                    window.location.reload(); 
                  } catch (err: any) {
                    console.error("Logout failed:", err);
                  }
                }}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 shadow-sm border border-red-700 cursor-pointer"
                title="تسجيل الخروج من المنصة"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            )}
 
            {/* Seeding tools */}
            {!isDbOnline && (
              <button
                onClick={handleSeedDatabaseCloud}
                disabled={seedingLoading}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1 hover:shadow-md cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-white ${seedingLoading ? "animate-spin" : ""}`} />
                تحديث البيانات
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 2. Main Workstation Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
        {confirmation && (
          <ConfirmationModal confirmation={confirmation} onCancel={() => setConfirmation(null)} />
        )}
        {!currentUser ? (
          <AuthPortal 
            stores={stores}
            setStores={setStores}
            users={users}
            setUsers={setUsers}
            setCurrentUser={setCurrentUser}
            isDbOnline={isDbOnline}
          />
        ) : currentUser.needsPasswordChange ? (
          <ChangePasswordModal user={currentUser} onPasswordChanged={() => {
            setCurrentUser(prev => prev ? {...prev, needsPasswordChange: false} : null);
          }} />
        ) : (
          <>
            {currentUser.role === 'super_admin' ? (
              <SuperAdminView 
                stores={stores} 
                setStores={setStores}
                users={users}
                setUsers={setUsers}
                reports={reports}
                setReports={setReports}
                currentUser={currentUser}
                isDbOnline={isDbOnline}
              />
            ) : (
              <OfficeOwnerView 
                currentUser={currentUser}
                stores={stores}
                vehicles={vehicles}
                setVehicles={setVehicles}
                drivers={drivers}
                setDrivers={setDrivers}
                reports={reports}
                setReports={setReports}
                contracts={contracts}
                setContracts={setContracts}
                isDbOnline={isDbOnline}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-3.5 px-4 border-t border-slate-800 mt-12 text-center text-xs" dir="rtl">
        <p>© 2026 نظام مسار السحابي لإدارة المركبات لشركات قطاع التأجير في سوريا. جميع البيانات مشفرة ومؤمنة سحابياً.</p>
      </footer>

    </div>
  );
}

function ConfirmationModal({ 
  confirmation, 
  onCancel 
}: { 
  confirmation: { isOpen: boolean; message: string; onConfirm: () => void; }; 
  onCancel: () => void;
}) {
  if (!confirmation.isOpen) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-[200]">
      <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl text-right" dir="rtl">
        <h3 className="text-sm font-bold text-slate-800 mb-4">تأكيد الإجراء</h3>
        <p className="text-slate-600 text-xs mb-6">{confirmation.message}</p>
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 bg-slate-100 text-slate-700 py-2 rounded-lg text-xs font-bold">إلغاء</button>
          <button onClick={() => {
            confirmation.onConfirm();
            onCancel();
          }} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-xs font-bold">تأكيد</button>
        </div>
      </div>
    </div>
  );
}

function ChangePasswordModal({ user, onPasswordChanged }: { user: UserProfile, onPasswordChanged: () => void }) {
  const [newPass, setNewPass] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || newPass.length < 6) {
      alert("يرجى إدخال كلمة مرور جديدة (لا تقل عن 6 محارف)");
      return;
    }
    setLoading(true);
    try {
      await updatePassword(auth.currentUser, newPass);
      await updateDoc(doc(db, "users", user.id), { needsPasswordChange: false });
      alert("تم تغيير كلمة المرور بنجاح!");
      onPasswordChanged();
    } catch (err: any) {
      console.error(err);
      alert(`حدث خطأ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-[100]">
      <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl text-right" dir="rtl">
        <h2 className="text-lg font-bold text-slate-800 mb-2">تحديث كلمة المرور الإلزامي</h2>
        <p className="text-slate-500 text-xs mb-6">يرجى تعيين كلمة مرور جديدة لحسابك للمتابعة.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input 
            type="password"
            placeholder="كلمة المرور الجديدة"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
            required
          />
          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-emerald-600 text-white py-2 rounded-xl text-sm font-bold"
          >
            {loading ? "جاري التحديث..." : "حفظ كلمة المرور"}
          </button>
        </form>
      </div>
    </div>
  );
}


function AuthPortal({
  stores,
  setStores,
  users,
  setUsers,
  setCurrentUser,
  isDbOnline
}: {
  stores: StoreOffice[];
  setStores: React.Dispatch<React.SetStateAction<StoreOffice[]>>;
  users: UserProfile[];
  setUsers: React.Dispatch<React.SetStateAction<UserProfile[]>>;
  setCurrentUser: (user: UserProfile | null) => void;
  isDbOnline: boolean;
}) {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  
  // Login states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      alert("يرجى إدخال البريد الإلكتروني وكلمة المرور");
      return;
    }
    setLoginLoading(true);
    setCurrentUser(null);

    console.log("Attempting login for:", loginEmail);
    try {
      // 1. Authenticate with Firebase Auth
      await signInWithEmailAndPassword(auth, loginEmail, loginPassword);
      // Profile fetching handled by onAuthStateChanged
    } catch (err: any) {
      console.error("Login attempt failed:", err);
      let errorMessage = "حدث خطأ غير متوقع أثناء تسجيل الدخول.";
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        errorMessage = "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
      } else if (err.code === "auth/network-request-failed") {
        errorMessage = "خطأ في الاتصال بالشبكة. يرجى التحقق من اتصال الإنترنت.";
      } else if (err.message) {
        errorMessage = err.message;
      }
      alert(`فشل تسجيل الدخول: ${errorMessage}`);
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden mt-6">
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-6 text-white text-center">
        <Building2 className="w-10 h-10 mx-auto mb-2 opacity-90" />
        <h2 className="font-sans font-extrabold text-xl">بوابة الدخول الموحدة لمكاتب تأجير السيارات</h2>
        <p className="text-teal-100 text-xs mt-1">المنصة المركزية المشتركة في الجمهورية العربية السورية لخدمة قطاع النقل والتأجير التجاري</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-250">
        <button
          onClick={() => setActiveTab('login')}
          className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all ${activeTab === 'login' ? 'border-emerald-600 text-emerald-600 bg-slate-50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          تسجيل الدخول للمكاتب
        </button>
        <button
          onClick={() => setActiveTab('signup')}
          className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all ${activeTab === 'signup' ? 'border-emerald-600 text-emerald-600 bg-slate-50' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          انضمام مكتب جديد
        </button>
      </div>

      {activeTab === 'login' ? (
        <form onSubmit={handleLoginSubmit} className="p-6 space-y-4 text-right" dir="rtl">
          <div>
            <label className="block text-slate-700 text-xs font-semibold mb-1.5">البريد الإلكتروني التجاري المعتمد</label>
            <input
              type="email"
              required
              placeholder="example@masar.sy"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-700 text-xs font-semibold mb-1.5">كلمة المرور المؤمنة</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right"
            />
          </div>

          <button
            type="submit"
            disabled={loginLoading}
            className="w-full mt-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-sans font-bold py-2.5 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            {loginLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            تأمين وتصريح الدخول
          </button>
        </form>
      ) : (
        <NewOfficeSignupForm 
          stores={stores}
          setStores={setStores}
          users={users}
          setUsers={setUsers}
          setCurrentUser={setCurrentUser}
          isDbOnline={isDbOnline}
        />
      )}
    </div>
  );
}

/* =========================================================================================
   VIEW: NEW OFFICE SIGNUP FORM (دورة حياة الحساب من التسجيل حتى القبول)
   ========================================================================================= */

function NewOfficeSignupForm({
  stores,
  setStores,
  users,
  setUsers,
  setCurrentUser,
  isDbOnline
}: {
  stores: StoreOffice[];
  setStores: React.Dispatch<React.SetStateAction<StoreOffice[]>>;
  users: UserProfile[];
  setUsers: React.Dispatch<React.SetStateAction<UserProfile[]>>;
  setCurrentUser: (user: UserProfile | null) => void;
  isDbOnline: boolean;
}) {
  const [officeName, setOfficeName] = useState("");
  const [address, setAddress] = useState("دمشق، شارع بغداد");
  const [licenseNo, setLicenseNo] = useState("");
  const [phone, setPhone] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!officeName || !licenseNo || !phone || !ownerName || !email || !password) {
      alert("الرجاء ملء كافة الحقول الإلزامية");
      return;
    }
    
    if (password !== confirmPassword) {
      alert("كلمة المرور غير متطابقة. يرجى التأكد من إدخالها بشكل صحيح.");
      return;
    }

    setSubmitting(true);
    
    try {
      let finalUserId = `user_${Date.now()}`;
      const newStoreId = `store_${Date.now()}`;

      // 1. Create firebase auth user if connected/possible
      if (isDbOnline) {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, email, password);
          finalUserId = userCredential.user.uid;
          await signOut(auth); // Prevent auto-login
        } catch (authErr: any) {
          console.warn("Auth registration in Firebase failed, fallback to simulated user id:", authErr);
          if (authErr.code === 'email-already-in-use') {
            alert("هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.");
            setSubmitting(false);
            return;
          }
        }
      }

      const newStore: StoreOffice = {
        id: newStoreId,
        name: officeName,
        address,
        licenseNo,
        phone,
        ownerName,
        ownerEmail: email,
        status: "pending",
        createdAt: new Date().toISOString()
      };

      const newOwner: UserProfile = {
        id: finalUserId,
        storeId: newStoreId,
        email,
        fullName: ownerName,
        role: "owner",
        status: "pending",
        createdAt: new Date().toISOString()
      };

      // Ensure they get written to Firestore if online!
      if (isDbOnline) {
        try {
          await setDoc(doc(db, "stores", newStoreId), newStore);
          await setDoc(doc(db, "users", finalUserId), newOwner);
        } catch (dbErr: any) {
          console.error("Error writing signup to database:", dbErr);
        }
      }

      // Update state & simulation
      setStores(prev => [...prev.filter(s => s.ownerEmail !== email), newStore]);
      setUsers(prev => [...prev.filter(u => u.email !== email), newOwner]);

      alert("تم تسجيل مكتبكم بنجاح وتقديم طلب الترخيص للمنصة العامة! حالتك قيد التدقيق حالياً.");
    } catch (error: any) {
      alert(`فشل التسجيل: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-b-3xl overflow-hidden">
      <form onSubmit={handleSubmit} className="p-6 space-y-5 text-right font-sans" dir="rtl">
        <div>
          <h3 className="text-slate-800 font-bold border-b border-slate-150 pb-2 mb-4 flex items-center gap-1.5 text-base text-teal-600">
            <Building2 className="w-4 h-4" /> معلومات مكتب السيارات التجاري
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">اسم المكتب التجاري المعتمد <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                required
                placeholder="مثال: مكتب الشهب الأنيق لتأجير السيارات"
                value={officeName} 
                onChange={(e) => setOfficeName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right"
              />
            </div>
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">رقم السجل التجاري / الترخيص <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                required
                placeholder="مثال: س ت-٢٠٢٦-٩٩"
                value={licenseNo} 
                onChange={(e) => setLicenseNo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">العنوان بالتفصيل في سوريا <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                required
                placeholder="مثال: دمشق، الميدان، مقابل مشفى الباسل"
                value={address} 
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right"
              />
            </div>
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">هاتف المكتب المعتمد <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                required
                placeholder="مثال: 011-223344"
                value={phone} 
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-slate-800 font-bold border-b border-slate-150 pb-2 mb-4 flex items-center gap-1.5 text-base text-teal-600">
            <UserCheck className="w-4 h-4" /> بيانات صاحب الحساب التفصيلية
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">الاسم الكامل لصاحب المكتب <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                required
                placeholder="مثال: عبد السلام المفتي"
                value={ownerName} 
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right"
              />
            </div>
            <div>
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">البريد الإلكتروني للإدارة العامة <span className="text-red-500">*</span></label>
              <input 
                type="email" 
                required
                placeholder="malek@bawabati.sy"
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">كلمة المرور المشفرة للوصول <span className="text-red-500">*</span></label>
              <input 
                type="password" 
                required
                placeholder="********"
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-slate-700 text-xs font-semibold mb-1.5">تأكيد كلمة المرور <span className="text-red-500">*</span></label>
              <input 
                type="password" 
                required
                placeholder="********"
                value={confirmPassword} 
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-teal-500 focus:outline-none text-sm transition-colors text-right"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-teal-50 border border-teal-100 p-4 rounded-xl text-xs text-teal-850">
          <ShieldAlert className="w-6 h-6 text-teal-600 flex-shrink-0" />
          <p>عند إرسال الطلب، يتم إخضاع البيانات للتدقيق من قبل الإدارة العامة للمنصة من ثم تحويل الحالة. سيتم إرسال بلاغ بالبريد الإلكتروني لصاحب المكتب فور التفعيل التام لتسجيل السيارات.</p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-sans font-bold py-3 px-6 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm"
        >
          {submitting ? "جاري إرسال البيانات الموحدة..." : "إرسال طلب الانضمام والتوقيع"}
        </button>
      </form>
    </div>
  );
}


/* =========================================================================================
   VIEW: SUPER ADMIN VIEW (حساب الإدارة العامة - Super Admin)
   ========================================================================================= */

function SuperAdminView({
  stores,
  setStores,
  users,
  setUsers,
  reports,
  setReports,
  currentUser,
  isDbOnline
}: {
  stores: StoreOffice[];
  setStores: React.Dispatch<React.SetStateAction<StoreOffice[]>>;
  users: UserProfile[];
  setUsers: React.Dispatch<React.SetStateAction<UserProfile[]>>;
  reports: BlacklistReport[];
  setReports: React.Dispatch<React.SetStateAction<BlacklistReport[]>>;
  currentUser: UserProfile;
  isDbOnline: boolean;
}) {
  const [activeTab, setActiveTab] = useState<'requests' | 'offices' | 'reports' | 'employees'>('requests');
  
  // Pending offices
  const pendingStores = stores.filter(s => s.status === 'pending');
  // Active stores
  const activeStores = stores.filter(s => s.status !== 'pending');

  // Employee/Admin creation helpers
  const [empStoreId, setEmpStoreId] = useState("");
  const [empName, setEmpName] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPassword, setEmpPassword] = useState("");
  const [empRole, setEmpRole] = useState<UserRole>('employee');

  // Central Blacklist report creation helpers
  const [repName, setRepName] = useState("");
  const [repIdNum, setRepIdNum] = useState("");
  const [repDetails, setRepDetails] = useState("");

  const handleApproveStore = async (storeId: string) => {
    // 1. Set store state Active
    setStores(prev => prev.map(s => s.id === storeId ? { ...s, status: 'active' } : s));
    // 2. Set related owners/emails to active too!
    setUsers(prev => prev.map(u => u.storeId === storeId ? { ...u, status: 'active' } : u));
    
    if (isDbOnline) {
      try {
        const storeToApprove = stores.find(s => s.id === storeId);
        if (storeToApprove) {
          await setDoc(doc(db, "stores", storeId), { ...storeToApprove, status: 'active' }, { merge: true });
        }
        const relatedOwner = users.find(u => u.storeId === storeId);
        if (relatedOwner) {
          await setDoc(doc(db, "users", relatedOwner.id), { ...relatedOwner, status: 'active' }, { merge: true });
        }
      } catch (err) {
        console.error("Error approving store in Firestore:", err);
      }
    }
    alert("تم تفعيل وتوثيق المكتب بنجاح! يمكنه الآن العمل والوصول للمنظومة.");
  };

  const handleToggleFreezeStore = async (storeId: string, currentStatus: 'active' | 'suspended') => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    setStores(prev => prev.map(s => s.id === storeId ? { ...s, status: nextStatus } : s));
    setUsers(prev => prev.map(u => u.storeId === storeId ? { ...u, status: nextStatus } : u));
    
    if (isDbOnline) {
      try {
        const targetStore = stores.find(s => s.id === storeId);
        if (targetStore) {
          await setDoc(doc(db, "stores", storeId), { ...targetStore, status: nextStatus }, { merge: true });
        }
        const relatedOwner = users.find(u => u.storeId === storeId);
        if (relatedOwner) {
          await setDoc(doc(db, "users", relatedOwner.id), { ...relatedOwner, status: nextStatus }, { merge: true });
        }
      } catch (err) {
        console.error("Error toggling store status in Firestore:", err);
      }
    }
    alert(nextStatus === 'suspended' ? "تم تجميد حسابات وصلاحيات هذا المكتب بنجاح!" : "تم إعادة تفعيل الصلاحيات للمكتب بنجاح!");
  };

  const handleDeleteStore = async (storeId: string) => {
    confirmState.set({
      isOpen: true,
      message: "هل أنت متأكد من حذف هذا المكتب نهائياً من الشبكة الموحدة؟ لا يمكن التراجع!",
      onConfirm: async () => {
        try {
          setStores(prev => prev.filter(s => s.id !== storeId));
          setUsers(prev => prev.filter(u => u.storeId !== storeId));
          
          if (isDbOnline) {
            await deleteDoc(doc(db, "stores", storeId));
            const relatedOwners = users.filter(u => u.storeId === storeId);
            for (const u of relatedOwners) {
              await deleteDoc(doc(db, "users", u.id));
            }
          }
          alert("تم حذف المكتب وبخاناته المرتبطة بنجاح.");
        } catch (err: any) {
          console.error("Error deleting store:", err);
          alert(`حدث خطأ أثناء حذف المكتب: ${err.message}`);
        }
      }
    });
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((empRole === 'employee' || empRole === 'admin') && !empStoreId) {
      alert("يرجى اختيار مكتب معتمد للمستخدم لتبعيتة الفروعية!");
      return;
    }
    if (!empName || !empEmail || !empPassword) return;

    if (empRole === 'super_admin' && currentUser?.email !== "dev.abdulelah1@gmail.com") {
      alert("لا تملك الصلاحية لإضافة مدير عام (Super Admin)!");
      return;
    }

    try {
      // Note: Firebase mandates an auto-login when creating a user, which will switch the session to the new user.
      // The admin will need to log back in after this operation.
      const userCredential = await createUserWithEmailAndPassword(auth, empEmail, empPassword);
      const newUserId = userCredential.user.uid;
      
      const newUser: UserProfile = {
        id: newUserId,
        storeId: (empRole === 'employee' || empRole === 'admin') ? empStoreId : null,
        email: empEmail.trim().toLowerCase(),
        fullName: empName,
        role: empRole,
        status: "active",
        createdAt: new Date().toISOString(),
        needsPasswordChange: true
      };

      if (isDbOnline) {
        await setDoc(doc(db, "users", newUserId), newUser);
      }

      setUsers(prev => [...prev.filter(u => u.id !== newUserId), newUser]);
      setEmpName("");
      setEmpEmail("");
      setEmpPassword("");
      setEmpRole("employee");
      alert("تم تسجيل وتفويض الحساب بنجاح! سيتم تسجيل خروجك حالياً. يرجى تسجيل الدخول مجدداً بصفتك مدير للحساب.");
      await signOut(auth);
    } catch (err: any) {
      console.error("Error creating user:", err);
      if (err.code === 'auth/email-already-in-use') {
        alert("هذا البريد الإلكتروني مستخدم بالفعل في حساب آخر. لا يمكن إنشاء حساب جديد بنفس البريد. يرجى تجربة بريد إلكتروني آخر أو تسجيل الدخول بالحساب الموجود.");
      } else {
        alert(`حدث خطأ أثناء إنشاء الحساب: ${err.message}`);
      }
    }
  };

  const handleDeleteUser = async (userId: string) => {
    const userToDelete = users.find(u => u.id === userId);
    
    if (!userToDelete) {
      console.warn("User not found for deletion:", userId);
      return;
    }
    
    console.log("Delete attempt details:", {
      userToDelete: userToDelete.email,
      currentUserEmail: currentUser?.email,
      isSuperAdmin: userToDelete.role === 'super_admin',
      isAuthorized: currentUser?.email?.toLowerCase() === "dev.abdulelah1@gmail.com"
    });

    if (userToDelete.id === currentUser?.id) {
      alert("لا يمكنك حذف حسابك الشخصي!");
      return;
    }

    if (userToDelete.role === 'super_admin' && currentUser?.email?.toLowerCase() !== "dev.abdulelah1@gmail.com") {
      alert("لا تملك الصلاحية لحذف مدير عام (Super Admin)!");
      return;
    }

    confirmState.set({
      isOpen: true,
      message: "هل أنت متأكد من رغبتك في إزالة حساب هذا العضو نهائياً؟",
      onConfirm: async () => {
        try {
          setUsers(prev => prev.filter(u => u.id !== userId));
          
          if (isDbOnline) {
            await fetch('/api/delete-user', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ uid: userId })
            }).then(r => { if (!r.ok) throw new Error('Failed to delete user account'); });
            
            await deleteDoc(doc(db, "users", userId));
          }
          alert("تم حذف المستخدم بنجاح.");
        } catch (err: any) {
          console.error("Error deleting user:", err);
          alert(`حدث خطأ أثناء حذف المستخدم: ${err.message}`);
        }
      }
    });
  };

  const handleAddCentralReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repName || !repIdNum || !repDetails) return;

    const repId = `rep_${Date.now()}`;
    const newReport: BlacklistReport = {
      id: repId,
      driverId: repIdNum,
      driverName: repName,
      driverIdNumber: repIdNum,
      reportedByStoreId: "platform_admin",
      reportedByStoreName: "الإدارة العامة للمنصة",
      incidentDate: new Date().toISOString().split('T')[0],
      details: repDetails,
      status: "active",
      createdAt: new Date().toISOString()
    };

    if (isDbOnline) {
      try {
        await setDoc(doc(db, "reports", repId), newReport);
        alert("تم إضافة البلاغ بنجاح.");
      } catch (err: any) {
        console.error("Error saving central report to Firestore:", err);
        alert(`حدث خطأ أثناء إضافة البلاغ: ${err.message}`);
        return;
      }
    }

    setReports(prev => [newReport, ...prev]);
    setRepName("");
    setRepIdNum("");
    setRepDetails("");
    alert("تم تدوين البلاغ التمكيني وتعميمه فوراً على جميع مكاتب السيارات في سوريا!");
  };

  const handleDeleteReport = async (reportId: string) => {
    confirmState.set({
      isOpen: true,
      message: "بصفتك مديراً عاماً، هل تود إلغاء البلاغ الأمني المحدد؟",
      onConfirm: async () => {
        try {
          setReports(prev => prev.filter(r => r.id !== reportId));
          
          if (isDbOnline) {
            await deleteDoc(doc(db, "reports", reportId));
          }
          alert("تم حذف البلاغ بنجاح.");
        } catch (err: any) {
          console.error("Error deleting report:", err);
          alert(`حدث خطأ أثناء حذف البلاغ: ${err.message}`);
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
        <div>
          <h2 className="font-sans font-bold text-xl flex items-center gap-2">
            <span className="bg-emerald-500 w-2.5 h-2.5 rounded-full inline-block animate-pulse"></span>
            لوحة تحكم الإدارة العامة (Super Admin)
          </h2>
          <p className="text-slate-400 text-sm mt-1">إشراف كلي على السجل القومي لتأجير السيارات، تفعيل مكاتب التأجير، إدارة البلاغات المركزية السورية</p>
        </div>
        <div className="flex gap-2">
          <div className="bg-slate-800 border-r-4 border-emerald-500 px-4 py-2 rounded-xl text-center">
            <p className="text-[10px] text-slate-400">مكاتب معلقة</p>
            <p className="text-lg font-bold font-mono text-emerald-400">{pendingStores.length}</p>
          </div>
          <div className="bg-slate-800 border-r-4 border-blue-500 px-4 py-2 rounded-xl text-center">
            <p className="text-[10px] text-slate-400">إجمالي المكاتب</p>
            <p className="text-lg font-bold font-mono text-blue-400">{stores.length}</p>
          </div>
          <div className="bg-slate-800 border-r-4 border-amber-500 px-4 py-2 rounded-xl text-center">
            <p className="text-[10px] text-slate-400">البلاغات المعممة</p>
            <p className="text-lg font-bold font-mono text-amber-400">{reports.length}</p>
          </div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto pb-1 text-sm font-sans font-bold">
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2.5 rounded-t-xl transition-all flex items-center gap-1.5 ${activeTab === 'requests' ? 'bg-white border-t-2 border-emerald-500 text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <Building2 className="w-4 h-4" /> طلبات الانضمام المعلقة ({pendingStores.length})
        </button>
        <button
          onClick={() => setActiveTab('offices')}
          className={`px-4 py-2.5 rounded-t-xl transition-all flex items-center gap-1.5 ${activeTab === 'offices' ? 'bg-white border-t-2 border-emerald-500 text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <Compass className="w-4 h-4" /> إدارة المكاتب وفروعها ({activeStores.length})
        </button>
        <button
          onClick={() => setActiveTab('employees')}
          className={`px-4 py-2.5 rounded-t-xl transition-all flex items-center gap-1.5 ${activeTab === 'employees' ? 'bg-white border-t-2 border-emerald-500 text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <UserCheck className="w-4 h-4" /> الموظفين والمدراء العامين
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2.5 rounded-t-xl transition-all flex items-center gap-1.5 ${activeTab === 'reports' ? 'bg-white border-t-2 border-emerald-500 text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <ShieldAlert className="w-4 h-4" /> البلاغات المركزية المشتركة ({reports.length})
        </button>
      </div>

      {/* Tab Panels */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        
        {/* Panel 1: Requests */}
        {activeTab === 'requests' && (
          <div className="space-y-4">
            <h3 className="font-sans font-bold text-lg text-slate-800 border-b pb-2">طلبات تسجيل مكاتب مأجوري السيارات الجديدة</h3>
            {pendingStores.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                <CheckCircle2 className="w-12 h-12 mx-auto text-slate-300 mb-2" />
                لا يوجد اي طلبات حالياً
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingStores.map(st => (
                  <div key={st.id} className="border border-amber-200 bg-amber-50/20 rounded-2xl p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <span className="bg-amber-100 text-amber-800 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full">بانتظار المرجعية</span>
                        <h4 className="font-sans font-extrabold text-slate-900 text-base">{st.name}</h4>
                      </div>
                      <p className="text-slate-600 text-xs mt-2 flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-slate-400" /> {st.address}</p>
                      <div className="grid grid-cols-2 gap-2 mt-3 text-xs bg-white/65 p-2.5 rounded-xl border border-slate-100">
                        <div>
                          <p className="text-slate-400 text-[10px] font-sans">الترخيص التجاري</p>
                          <p className="font-medium text-slate-700 font-mono">{st.licenseNo}</p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-[10px] font-sans">الهاتف الأرضي</p>
                          <p className="font-medium text-slate-700">{st.phone}</p>
                        </div>
                        <div className="col-span-2 mt-1 pt-1.5 border-t border-slate-100">
                          <p className="text-slate-400 text-[10px] font-sans">بريد المالك العام</p>
                          <p className="font-semibold text-teal-850 font-mono">{st.ownerEmail}</p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-5 flex gap-2">
                      <button
                        onClick={() => handleApproveStore(st.id)}
                        className="flex-1 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-sans font-bold py-2 px-3 rounded-xl text-xs shadow transition-all"
                      >
                        قبول وتفعيل حساب المكتب
                      </button>
                      <button
                        onClick={() => handleDeleteStore(st.id)}
                        className="bg-red-50 hover:bg-red-100 text-red-650 p-2 rounded-xl transition-all"
                        title="رفض وحذف كلياً"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Panel 2: Offices Management */}
        {activeTab === 'offices' && (
          <div className="space-y-4">
            <h3 className="font-sans font-bold text-lg text-slate-800 border-b pb-2">سجل الفروع والمتاجر المعتمدة</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs" dir="rtl">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                    <th className="py-3 px-4">تفاصيل المكتب التجاري</th>
                    <th className="py-3 px-4">المالك العام والبريد</th>
                    <th className="py-3 px-4">رقم الترخيص</th>
                    <th className="py-3 px-4">هاتف التواصل</th>
                    <th className="py-3 px-4 text-center">أمن الحالة</th>
                    <th className="py-3 px-2 text-left">العمليات السيادية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150">
                  {activeStores.map(st => (
                    <tr key={st.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{st.name}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{st.address}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-700">{st.ownerName}</p>
                        <p className="text-[10px] text-teal-850 font-mono mt-0.5">{st.ownerEmail}</p>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-600">{st.licenseNo}</td>
                      <td className="py-3 px-4 text-slate-600">{st.phone}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${st.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {st.status === 'active' ? "نشط ومفعّل" : "مجمد الاشتراك"}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-left space-x-1 space-x-reverse">
                        <button
                          onClick={() => handleToggleFreezeStore(st.id, st.status as any)}
                          className={`px-2.5 py-1 rounded-lg font-sans font-bold text-[10px] transition-all ${st.status === 'active' ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
                        >
                          {st.status === 'active' ? "تجميد الصلاحية" : "إيداع التمكين"}
                        </button>
                        <button
                          onClick={() => handleDeleteStore(st.id)}
                          className="bg-red-50 hover:bg-red-100 text-red-650 p-1.5 rounded-lg transition-all"
                          title="حذف المكتب"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Panel 3: Employees & Admins Management */}
        {activeTab === 'employees' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left Form */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 md:col-span-1">
                <h4 className="font-sans font-extrabold text-sm text-slate-800 mb-3 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-emerald-500" /> إضافة وتفويض مستخدم جديد
                </h4>
                <form onSubmit={handleAddEmployee} className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">المستوى والرقابة (الدور الممنوح)</label>
                    <select
                      value={empRole}
                      onChange={(e) => {
                        const val = e.target.value as UserRole;
                        setEmpRole(val);
                        if (val === 'super_admin' || val === 'admin') {
                          setEmpStoreId("");
                        }
                      }}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right bg-white"
                    >
                      <option value="employee">موظف فرعي تتبع مكتب محدد (Employee)</option>
                      <option value="admin">مشرف فرعي (Admin)</option>
                      {currentUser?.email === "dev.abdulelah1@gmail.com" && <option value="super_admin">مدير عام (Super Admin)</option>}
                    </select>
                  </div>

                  {empRole === 'employee' && (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">المكتب التابع له</label>
                      <select
                        value={empStoreId}
                        onChange={(e) => setEmpStoreId(e.target.value)}
                        required={empRole === 'employee'}
                        className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right bg-white"
                      >
                        <option value="">-- اختر المكتب التابع له --</option>
                        {activeStores.map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">الاسم الكامل</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: يوسف الخالد"
                      value={empName}
                      onChange={(e) => setEmpName(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">البريد الإلكتروني</label>
                    <input
                      type="email"
                      required
                      placeholder="yousef@masar.sy"
                      value={empEmail}
                      onChange={(e) => setEmpEmail(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">كلمة المرور المؤقتة</label>
                    <input
                      type="password"
                      required
                      placeholder="********"
                      value={empPassword}
                      onChange={(e) => setEmpPassword(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-1.5 px-3 rounded-lg text-xs font-bold font-sans transition-all flex items-center justify-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    {empRole === 'super_admin' ? "توليد وتفويض مدير عام ثانٍ" : "تدوين حساب الموظف المساعد"}
                  </button>
                </form>
              </div>

              {/* Right Table */}
              <div className="md:col-span-2 space-y-3">
                <h4 className="font-sans font-extrabold text-sm text-slate-800">قائمة حسابات الموظفين والمدراء بالشبكة</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs" dir="rtl">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-2.5 px-3">الاسم الكامل للعضو</th>
                        <th className="py-2.5 px-3">البريد الإلكتروني للولوج</th>
                        <th className="py-2.5 px-3">الدور / المستوى</th>
                        <th className="py-2.5 px-3">التبعية والمكتب</th>
                        <th className="py-2.5 px-3 text-left">العمليات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150">
                      {users.filter(u => u.role === 'employee' || u.role === 'super_admin').map(u => (
                        <tr key={u.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{u.fullName}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{u.email}</td>
                          <td className="py-2.5 px-3">
                            {u.role === 'super_admin' ? (
                              <span className="bg-slate-900 text-amber-400 text-[9px] px-2 py-0.5 rounded-full font-bold">مدير عام المشرف</span>
                            ) : (
                              <span className="bg-teal-50 text-teal-800 border border-teal-200 text-[9px] px-2 py-0.5 rounded-full">موظف في فرع</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-600">
                            {u.role === 'super_admin' ? (
                              <span className="text-amber-700">الإدارة العامة للمنصة</span>
                            ) : (
                              stores.find(s => s.id === u.storeId)?.name || u.storeId || "غير محدد"
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-left">
                            <button
                              onClick={() => handleDeleteUser(u.id)}
                              className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-1 rounded-lg transition-colors"
                              title="حذف الحساب"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Panel 4: Central Blacklist */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left input */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 md:col-span-1">
                <h4 className="font-sans font-extrabold text-sm text-slate-850 mb-3 flex items-center gap-1.5">
                  <ShieldAlert className="w-4.5 h-4.5 text-red-500" /> تسجيل بلاغ أمني مركزي
                </h4>
                <p className="text-[11px] text-slate-400 mb-3">يمكنك كمدير عام إصدار بلاغات تحفيزية ضد سائقين متهربين أو مرتكبي حوادث لتنبيه كافة الفروع فوراً.</p>
                <form onSubmit={handleAddCentralReport} className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">الاسم الكامل للسائق المطلوب</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: رامي عبد اللطيف خليل"
                      value={repName}
                      onChange={(e) => setRepName(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-red-500 text-xs text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">الرقم الوطني / جواز السفر</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: 01030045618"
                      value={repIdNum}
                      onChange={(e) => setRepIdNum(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-red-500 text-xs text-right font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">تفاصيل الشكوى والخلل الأمني</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="تخلف عن دفع المخالفة وسرقة أجزاء من السيارة..."
                      value={repDetails}
                      onChange={(e) => setRepDetails(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-red-500 text-xs text-right"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-red-600 hover:bg-red-500 text-white py-1.5 px-3 rounded-lg text-xs font-bold font-sans transition-all flex items-center justify-center gap-1"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> تعميم البلاغ الأمني الفوري
                  </button>
                </form>
              </div>

              {/* Right list */}
              <div className="md:col-span-2 space-y-3">
                <h4 className="font-sans font-extrabold text-sm text-slate-800">البلاغات الأمنية المشتركة النشطة</h4>
                <div className="space-y-3">
                  {reports.length === 0 ? (
                    <div className="text-center py-10 bg-slate-50 rounded-xl text-slate-400 text-xs">
                      لا يوجد شكاوى أو بلاغات مدونة حالياً في الشبكة.
                    </div>
                  ) : (
                    reports.map(rep => (
                      <div key={rep.id} className="border border-red-200 bg-red-50/15 rounded-xl p-4 relative" dir="rtl">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-1.5">
                            <span className="bg-red-100 text-red-800 text-[9px] uppercase font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5">
                              <ShieldAlert className="w-3 h-3" /> بلاغ مركزي نشط
                            </span>
                          </div>
                          <button
                            onClick={() => handleDeleteReport(rep.id)}
                            className="text-red-400 hover:text-red-700 p-1 bg-red-50 rounded-lg transition-colors"
                            title="إلغاء وتفنيد البلاغ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <p className="text-slate-450 text-[10px]">المستهدف بالبلاغ</p>
                            <p className="font-extrabold text-slate-900">{rep.driverName}</p>
                          </div>
                          <div>
                            <p className="text-slate-450 text-[10px]">الرقم الوطني / جواز السفر</p>
                            <p className="font-mono font-bold text-slate-700">{rep.driverIdNumber}</p>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 bg-white/70 p-2.5 rounded-lg border border-slate-100 mt-2">
                          <strong>تفاصيل الحادثة:</strong> {rep.details}
                        </p>
                        <div className="mt-2 text-[9px] text-slate-400 flex items-center justify-between border-t border-slate-100 pt-1.5">
                          <span>المصدر: {rep.reportedByStoreName}</span>
                          <span>تاريخ التدوين: {new Date(rep.createdAt).toLocaleDateString('ar-SY')}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}


/* =========================================================================================
   VIEW: OFFICE OWNER & EMPLOYEES VIEW (حساب صاحب المكتب وموظفيه)
   ========================================================================================= */

function OfficeOwnerView({
  currentUser,
  stores,
  vehicles,
  setVehicles,
  drivers,
  setDrivers,
  reports,
  setReports,
  contracts,
  setContracts,
  isDbOnline
}: {
  currentUser: UserProfile;
  stores: StoreOffice[];
  vehicles: Vehicle[];
  setVehicles: React.Dispatch<React.SetStateAction<Vehicle[]>>;
  drivers: Driver[];
  setDrivers: React.Dispatch<React.SetStateAction<Driver[]>>;
  reports: BlacklistReport[];
  setReports: React.Dispatch<React.SetStateAction<BlacklistReport[]>>;
  contracts: RentalContract[];
  setContracts: React.Dispatch<React.SetStateAction<RentalContract[]>>;
  isDbOnline: boolean;
}) {
  const storeId = currentUser.storeId || "";
  const store = stores.find(s => s.id === storeId);
  const activeTab = store?.status === 'pending' ? 'locked' : 'dashboard';
  
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'fleet' | 'rental' | 'returns'>('dashboard');

  // Scanner modal activator
  const [showScanner, setShowScanner] = useState(false);

  // States for fleet fleet creations
  const [carBrand, setCarBrand] = useState("");
  const [carModel, setCarModel] = useState("");
  const [carYear, setCarYear] = useState(2022);
  const [carPlate, setCarPlate] = useState("دمشق - ");
  const [carPrice, setCarPrice] = useState(35);
  const [carCurrency, setCarCurrency] = useState<Currency>("USD");
  const [carInsurance, setCarInsurance] = useState("شامل عادي");
  const [carColor, setCarColor] = useState("أبيض");

  // Rental Renting flow states (Steps Order)
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [driverType, setDriverType] = useState<'citizen' | 'foreigner'>('citizen');
  const [driverIdNumber, setDriverIdNumber] = useState("");
  
  // OCR populated / or manual driver register inputs
  const [driverFullName, setDriverFullName] = useState("");
  const [driverNationality, setDriverNationality] = useState("سوري");
  const [driverPhone, setDriverPhone] = useState("");
  const [driverLicense, setDriverLicense] = useState("");

  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState("09:00");
  const [endDate, setEndDate] = useState(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [endTime, setEndTime] = useState("09:00");
  const [discountVal, setDiscountVal] = useState(0);
  const [secDeposit, setSecDeposit] = useState(100);
  const [paymentCurrency, setPaymentCurrency] = useState<Currency>("USD");
  const [exchangeRate, setExchangeRate] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'office_credit'>('cash');
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'partially_paid' | 'unpaid'>('paid');
  
  // Custom user parameters: pre-filled from car but fully editable upon contract creation
  const [startOdometer, setStartOdometer] = useState<number>(0);
  const [startFuelLevel, setStartFuelLevel] = useState<'1/4' | '1/2' | '3/4' | 'Full'>('Full');

  // Closed checkout screen states
  const [selectedReturnContractId, setSelectedReturnContractId] = useState("");
  const [returnOdometer, setReturnOdometer] = useState<number>(0);
  const [returnFuelLevel, setReturnFuelLevel] = useState<'1/4' | '1/2' | '3/4' | 'Full'>('Full');
  const [penaltyFee, setPenaltyFee] = useState<number>(0);
  const [penaltyDetails, setPenaltyDetails] = useState("");

  // Filtered store objects
  const storeVehicles = vehicles.filter(v => v.storeId === storeId);
  const storeContracts = contracts.filter(c => c.storeId === storeId);
  const activeRentContracts = storeContracts.filter(c => c.status === 'active');
  
  // Checking drivers & report statistics
  const currentCheckedDriverInSharedDb = drivers.find(d => d.id === driverIdNumber);
  const activeWarningsAgainstCheckedDriver = reports.filter(r => r.driverIdNumber === driverIdNumber && r.status === 'active');

  // Automatically update exchange rates and vehicle counters on select
  useEffect(() => {
    if (selectedVehicleId) {
      const v = vehicles.find(car => car.id === selectedVehicleId);
      if (v) {
        // Enforce preset starting odometer and fuel level from the selected car
        setStartOdometer(v.odometer || 0);
        setStartFuelLevel((v.fuelLevel as any) || 'Full');

        // Exchange rates updates
        if (v.currency === paymentCurrency) {
          setExchangeRate(1);
        } else {
          // Set static exchange rates for USD, EUR, and SYP
          if (v.currency === "USD" && paymentCurrency === "SYP") setExchangeRate(15000);
          else if (v.currency === "EUR" && paymentCurrency === "SYP") setExchangeRate(16200);
          else if (v.currency === "SYP" && paymentCurrency === "USD") setExchangeRate(1 / 15000);
          else if (v.currency === "USD" && paymentCurrency === "TRY") setExchangeRate(32);
          else if (v.currency === "TRY" && paymentCurrency === "USD") setExchangeRate(1 / 32);
          else setExchangeRate(1); // Standard fallback
        }
      }
    }
  }, [paymentCurrency, selectedVehicleId, vehicles]);

  // If user is pending, block complete interface
  if (store?.status === 'pending') {
    return (
      <div className="max-w-3xl mx-auto mt-10" dir="rtl">
        <div className="bg-white rounded-3xl border border-amber-200 outline outline-4 outline-amber-500/10 p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-500 border border-amber-200 animate-pulse">
            <ShieldAlert className="w-8 h-8" />
          </div>
          
          <div className="space-y-2">
            <h2 className="font-sans font-black text-2xl text-slate-850">طلب المراجعة معلق بقيد الإدارة</h2>
            <p className="text-emerald-700 bg-emerald-50 border border-emerald-100 max-w-xl mx-auto py-2.5 px-4 rounded-xl text-xs font-semibold">
              تم استلام طلب الانضمام الخاص بك بنجاح. الحساب قيد المراجعة والتدقيق من قبل الإدارة العامة، وسيتم تفعيل ميزات النظام فور قبول طلبك.
            </p>
          </div>

          <div className="border border-slate-150 p-4 rounded-2xl bg-slate-50/50 max-w-lg mx-auto text-right text-xs space-y-2">
            <p className="font-bold text-slate-700 border-b pb-1">مستندات الترخيص المقدمة:</p>
            <p><strong className="text-slate-400">اسم المكتب التجاري:</strong> {store.name}</p>
            <p><strong className="text-slate-400">العنوان الجغرافي:</strong> {store.address}</p>
            <p><strong className="text-slate-400 font-mono">رقم السجل المعتمد:</strong> {store.licenseNo}</p>
            <p><strong className="text-slate-400">المرجع الهاتفي:</strong> {store.phone}</p>
            <p><strong className="text-slate-400">اسم المالك المعني:</strong> {store.ownerName}</p>
          </div>

          <p className="text-[10px] text-slate-400 leading-relaxed max-w-md mx-auto">
            (لأغراض استعراضية وتثبيت عملية التدقيق، يرجى الاستعانة بـ <strong>المحاكي العلوي المرفق</strong> والضغط على زر <strong>&quot;مدير عام&quot;</strong> للموافقة يدوياً على هذا الفرع لتراه ينشط على الفور!)
          </p>
        </div>
      </div>
    );
  }

  // --- Calculations for renting ---
  const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);
  const diffTime = Math.abs(new Date(`${endDate}T${endTime}`).getTime() - new Date(`${startDate}T${startTime}`).getTime());
  const calculatedDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const basePricePerDay = selectedVehicle?.pricePerDay || 0;
  
  // Total in transaction currency
  const calculatedSubtotal = Math.round(calculatedDays * basePricePerDay * exchangeRate);
  const calculatedTotalAmount = Math.max(0, calculatedSubtotal - discountVal);

  const handleAddNewCar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!carBrand || !carModel || !carPlate || !carPrice) return;

    const carId = `veh_${Date.now()}`;
    const newCar: Vehicle = {
      id: carId,
      storeId,
      brand: carBrand,
      model: carModel,
      year: carYear,
      plateNumber: carPlate,
      pricePerDay: Number(carPrice),
      currency: carCurrency,
      fuelLevel: "Full",
      odometer: 12000,
      status: "available",
      color: carColor,
      insuranceType: carInsurance,
      createdAt: new Date().toISOString()
    };

    if (isDbOnline) {
      try {
        await setDoc(doc(db, "stores", storeId, "vehicles", carId), newCar);
      } catch (err) {
        console.error("Error saving car to Firestore: ", err);
      }
    }

    setVehicles(prev => [...prev.filter(v => v.id !== carId), newCar]);
    setCarBrand("");
    setCarModel("");
    setCarPlate("دمشق - ");
    setCarPrice(35);
    alert("تم تدوين وإلحاق السيارة بالأسطول الخاص بك بنجاح!");
  };

  const handleDeleteCar = async (carId: string) => {
    confirmState.set({
      isOpen: true,
      message: "هل تود استبعاد وحذف هذه السيارة من الأسطول؟",
      onConfirm: async () => {
        if (isDbOnline) {
          try {
            await deleteDoc(doc(db, "stores", storeId, "vehicles", carId));
            setVehicles(prev => prev.filter(v => v.id !== carId));
            alert("تم حذف السيارة بنجاح.");
          } catch (err) {
            console.error("Error deleting car from Firestore: ", err);
            alert("حدث خطأ أثناء حذف السيارة.");
          }
        } else {
          setVehicles(prev => prev.filter(v => v.id !== carId));
        }
      }
    });
  };

  // Add a brand new driver centrally
  const handleRegisterDriverCentrally = async () => {
    if (!driverFullName || !driverIdNumber || !driverPhone) {
      alert("الرجاء ملء الاسم والرقم التعريفي ورقم الهاتف لتسجيل السائق");
      return;
    }

    const newDriver: Driver = {
      id: driverIdNumber,
      fullName: driverFullName,
      type: driverType,
      idNumber: driverIdNumber,
      nationality: driverNationality,
      phone: driverPhone,
      licenseNumber: driverLicense || "غير محدد",
      createdAt: new Date().toISOString(),
      createdByStoreId: storeId
    };

    if (isDbOnline) {
      try {
        await setDoc(doc(db, "drivers", driverIdNumber), newDriver);
      } catch (err) {
        console.error("Error saving driver to Firestore: ", err);
      }
    }

    setDrivers(prev => [...prev.filter(d => d.id !== driverIdNumber), newDriver]);
    alert("تم تدوين وتسجيل السائق في السجل الوطني الموحد! تم إلغاء القفل ويمكنك حجز العقد الآن.");
  };

  // Create contract transaction
  const handleCreateRentalContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleId || !driverIdNumber || !currentCheckedDriverInSharedDb) {
      alert("يرجى اختيار السيارة وتسجيل السائق وإكمال المتطلبات");
      return;
    }

    const conId = `con_${Date.now()}`;
    const newContract: RentalContract = {
      id: conId,
      storeId,
      vehicleId: selectedVehicleId,
      vehicleDetails: {
        brand: selectedVehicle?.brand || "",
        model: selectedVehicle?.model || "",
        plateNumber: selectedVehicle?.plateNumber || ""
      } as any,
      driverId: driverIdNumber,
      driverDetails: {
        fullName: currentCheckedDriverInSharedDb.fullName,
        phone: currentCheckedDriverInSharedDb.phone,
        nationality: currentCheckedDriverInSharedDb.nationality
      },
      startDate,
      startTime,
      endDate,
      endTime,
      numberOfDays: calculatedDays,
      pricePerDay: basePricePerDay,
      pricingCurrency: (selectedVehicle?.currency || 'USD') as any,
      paymentCurrency: paymentCurrency as any,
      exchangeRate,
      subtotal: calculatedSubtotal,
      discount: discountVal,
      totalAmount: calculatedTotalAmount,
      securityDeposit: secDeposit,
      securityDepositCurrency: paymentCurrency as any,
      startOdometer: Number(startOdometer),
      startFuelLevel: startFuelLevel,
      paymentMethod: paymentMethod as any,
      paymentStatus: paymentStatus as any,
      createdAt: new Date().toISOString(),
      status: "active"
    };

    if (isDbOnline) {
      try {
        // 1. Create contract subcollection doc
        await setDoc(doc(db, "stores", storeId, "contracts", conId), newContract);
        // 2. Mark vehicle status as rented in Firestore subcollection doc
        await setDoc(doc(db, "stores", storeId, "vehicles", selectedVehicleId), {
          ...selectedVehicle,
          status: 'rented'
        });
      } catch (err) {
        console.error("Error writing rental transaction to Firestore: ", err);
      }
    }

    // 1. Add contract
    setContracts(prev => [newContract, ...prev]);
    // 2. Change vehicle status to 'rented'
    setVehicles(prev => prev.map(v => v.id === selectedVehicleId ? { ...v, status: 'rented' } : v));

    // Reset inputs
    setSelectedVehicleId("");
    setDriverIdNumber("");
    setDriverFullName("");
    alert("تم تدوين وتأكيد عقد الإيجار بنجاح! تم حجز السيارة.");
  };

  // Submit returned car check-in
  const handleReturnCarCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const con = contracts.find(c => c.id === selectedReturnContractId);
    if (!con) return;

    if (returnOdometer <= con.startOdometer) {
      alert(`العداد الجديد يجب أن يكون أكبر من عداد البداية (${con.startOdometer} كم)`);
      return;
    }

    const remainingRefund = con.securityDeposit - penaltyFee;

    const updatedContract: RentalContract = {
      ...con,
      status: 'closed',
      returnOdometer,
      returnFuelLevel: returnFuelLevel as any,
      additionalFees: penaltyFee,
      additionalFeesDetails: penaltyDetails,
      finalRefund: remainingRefund,
      closedAt: new Date().toISOString()
    } as any;

    const originalCar = vehicles.find(v => v.id === con.vehicleId);
    const updatedCar: Vehicle = {
      ...(originalCar || {}),
      id: con.vehicleId,
      storeId: con.storeId,
      status: 'available',
      odometer: returnOdometer,
      fuelLevel: returnFuelLevel as any
    } as any;

    if (isDbOnline) {
      try {
        // Update contract status
        await setDoc(doc(db, "stores", con.storeId, "contracts", con.id), updatedContract);
        // Reset vehicle status & update odometer/fuel in subcollection
        await setDoc(doc(db, "stores", con.storeId, "vehicles", con.vehicleId), updatedCar);
      } catch (err) {
        console.error("Error closing contract on Firestore: ", err);
      }
    }

    // 1. Complete contract state
    setContracts(prev => prev.map(c => c.id === selectedReturnContractId ? updatedContract : c));

    // 2. Return vehicle to 'available' and update current fuel/KM!
    setVehicles(prev => prev.map(v => v.id === con.vehicleId ? updatedCar : v));

    setSelectedReturnContractId("");
    alert(`تم إغلاق عقد الإيجار بنجاح!
الرسوم المقتطعة: ${penaltyFee} ${getCurrencyArabic(con.paymentCurrency)}
مبلغ التأمين المسترد المتبقي للزبون: ${remainingRefund} ${getCurrencyArabic(con.paymentCurrency)}
السيارة عادت متاحة في الأسطول الموحد.`);
  };

  // Simple statistics calculations
  const totalRentedCars = storeVehicles.filter(v => v.status === 'rented').length;
  
  // Group earnings by currency paid
  const earningsByCurrency = storeContracts
    .filter(c => c.status === 'closed' || c.paymentStatus === 'paid')
    .reduce((acc, c) => {
      acc[c.paymentCurrency] = (acc[c.paymentCurrency] || 0) + c.totalAmount;
      return acc;
    }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      
      {/* Visual Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-emerald-600 font-sans font-extrabold text-xs uppercase bg-emerald-50 px-2.5 py-1 rounded-full">{store?.name}</span>
          <h2 className="font-sans font-extrabold text-slate-850 text-xl mt-2 flex items-center gap-1">لوحة إدارة المكتب وتأجير السيارات</h2>
          <p className="text-slate-400 text-xs mt-0.5">العنوان: {store?.address} | سجل ترخيص: <span className="font-mono">{store?.licenseNo}</span></p>
        </div>
        
        {/* Navigation Shortcuts */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1 text-xs font-sans font-bold">
          <button
            onClick={() => setCurrentTab('dashboard')}
            className={`px-3 py-1.5 rounded-lg transition-all ${currentTab === 'dashboard' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            نظرة عامة
          </button>
          <button
            onClick={() => setCurrentTab('fleet')}
            className={`px-3 py-1.5 rounded-lg transition-all ${currentTab === 'fleet' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            إدارة الأسطول ({storeVehicles.length})
          </button>
          <button
            onClick={() => setCurrentTab('rental')}
            className={`px-3 py-1.5 rounded-lg transition-all ${currentTab === 'rental' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            عقد تأجير جديد
          </button>
          <button
            onClick={() => setCurrentTab('returns')}
            className={`px-3 py-1.5 rounded-lg transition-all ${currentTab === 'returns' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            إرجاع وتسوية ({activeRentContracts.length})
          </button>
        </div>
      </div>

      {/* Main View Contents */}

      {/* CURRENT TAB: DASHBOARD OVERVIEW */}
      {currentTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Active Statistics cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <p className="text-[11px] text-slate-400 font-bold uppercase">المركبات المؤجرة حالياً</p>
                <p className="text-2xl font-black font-sans text-slate-900">{totalRentedCars} سيارات</p>
                <p className="text-[10px] text-slate-400">مجموع سيارات الأسطول: {storeVehicles.length}</p>
              </div>
              <div className="bg-emerald-50 p-3 rounded-2xl text-emerald-600">
                <Car className="w-8 h-8" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between shadow-sm md:col-span-2">
              <div className="space-y-1">
                <p className="text-[11px] text-slate-400 font-bold uppercase">صافي أرباح العقود المغلقة والمحصلة</p>
                <div className="flex flex-wrap gap-4 mt-1">
                  {Object.keys(earningsByCurrency).length === 0 ? (
                    <span className="text-slate-400 text-sm">-- لا يوجد مدفوعات حالياً --</span>
                  ) : (
                    Object.entries(earningsByCurrency).map(([cur, amount]) => (
                      <div key={cur} className="bg-slate-50 border px-3 py-1 rounded-xl flex items-center gap-1 text-sm font-bold font-mono text-emerald-850">
                        {amount.toLocaleString()} <span className="text-xs text-slate-400">{cur}</span>
                      </div>
                    ))
                  )}
                </div>
                <p className="text-[9px] text-slate-400 mt-1">يصنف الدخل حسب عملات السداد الفعلية المختارة لكل عقد</p>
              </div>
              <div className="bg-teal-50 p-3 rounded-2xl text-teal-600">
                <Coins className="w-8 h-8" />
              </div>
            </div>

          </div>

          {/* Quick List active contracts */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="font-sans font-bold text-sm text-slate-800 flex items-center gap-1.5"><FileText className="w-4 h-4 text-emerald-550" /> العقود النشطة التي لم تغلق بعد</h3>
            <div className="overflow-x-auto">
              {activeRentContracts.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">لا يوجد عقود جارية حالياً لسيارات مكتبك. اضغط على عقد تأجير جديد للبدء.</div>
              ) : (
                <table className="w-full text-right text-xs" dir="rtl">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2.5 px-3">رقم العقد</th>
                      <th className="py-2.5 px-3">السيارة ولوحتها</th>
                      <th className="py-2.5 px-3">اسم المستأجر</th>
                      <th className="py-2.5 px-3">فترة الإيجار والمستحق</th>
                      <th className="py-2.5 px-3 text-left">خيارات سريعة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150">
                    {activeRentContracts.map(c => (
                      <tr key={c.id}>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-500">#{c.id.slice(-6)}</td>
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-slate-900">{c.vehicleDetails.brand} {c.vehicleDetails.model}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{c.vehicleDetails.plateNumber}</p>
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-slate-800">{c.driverDetails.fullName}</p>
                          <p className="text-[10px] text-slate-450">{c.driverDetails.phone}</p>
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold">عدد أيام: {c.numberOfDays} ({c.startDate} إلى {c.endDate})</p>
                          <p className="text-emerald-800 font-mono font-bold">{c.totalAmount.toLocaleString()} {getCurrencyArabic(c.paymentCurrency)}</p>
                        </td>
                        <td className="py-2.5 px-3 text-left">
                          <button
                            onClick={() => {
                              setSelectedReturnContractId(c.id);
                              setReturnOdometer(c.startOdometer + 250); // Guess default return Counter
                              setReturnFuelLevel("Full");
                              setCurrentTab('returns');
                            }}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-semibold py-1 px-2.5 rounded text-[10px] transition-all"
                          >
                            إنهاء العقد وإرجاع السيارة
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CURRENT TAB: FLEET REGISTRY */}
      {currentTab === 'fleet' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Add a Car */}
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
            <h4 className="font-sans font-extrabold text-sm text-slate-850 mb-3 flex items-center gap-1.5 border-b pb-1.5">
              <Plus className="w-5 h-5 text-emerald-600" /> إضافة سيارة للأسطول
            </h4>
            <form onSubmit={handleAddNewCar} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">الماركة (Brand)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: كيا"
                    value={carBrand}
                    onChange={(e) => setCarBrand(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right animate-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">الطراز (Model)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: سيراتو"
                    value={carModel}
                    onChange={(e) => setCarModel(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">سنة التصنيع</label>
                  <input
                    type="number"
                    required
                    value={carYear}
                    onChange={(e) => setCarYear(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">رقم اللوحة السورية</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: دمشق - 123456"
                    value={carPlate}
                    onChange={(e) => setCarPlate(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">سعر التأجير اليومي</label>
                  <input
                    type="number"
                    required
                    value={carPrice}
                    onChange={(e) => setCarPrice(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">عملة التسعير المفضلة</label>
                  <select
                    value={carCurrency}
                    onChange={(e) => setCarCurrency(e.target.value as Currency)}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right font-bold"
                  >
                    <option value="USD">دولار أمريكي ($)</option>
                    <option value="EUR">يورو (€)</option>
                    <option value="SYP">ليرة سورية (ل.س)</option>
                    <option value="TRY">ليرة تركية (TRY)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">نوع التأمين</label>
                  <input
                    type="text"
                    value={carInsurance}
                    onChange={(e) => setCarInsurance(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">لون المركبة</label>
                  <input
                    type="text"
                    value={carColor}
                    onChange={(e) => setCarColor(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-1.5 focus:outline-none focus:border-emerald-500 text-xs text-right"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-bold py-2 rounded-xl text-xs shadow transition-all mt-2"
              >
                تثبيت السيارة بالأسطول
              </button>
            </form>
          </div>

          {/* Cars Fleet List */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="font-sans font-extrabold text-sm text-slate-800">أسطول مكاتب سياراتك المتاجر</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {storeVehicles.map(car => (
                <div key={car.id} className="bg-white border rounded-2xl p-4 flex flex-col justify-between shadow-sm relative">
                  <div>
                    <div className="flex justify-between items-start">
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${car.status === 'available' ? 'bg-emerald-100 text-emerald-800' : car.status === 'rented' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-800'}`}>
                        {car.status === 'available' ? "متاحة" : car.status === 'rented' ? "مؤجَّرة" : "صيانة"}
                      </span>
                      <h5 className="font-sans font-extrabold text-slate-900 text-base">{car.brand} {car.model} ({car.year})</h5>
                    </div>
                    <div className="mt-3 bg-slate-50 border p-2 rounded-xl text-xs grid grid-cols-2 gap-y-1 text-slate-600">
                      <div><span className="text-slate-400">لوحة:</span> <span className="font-semibold text-slate-800 font-sans">{car.plateNumber}</span></div>
                      <div><span className="text-slate-400">العداد:</span> <span className="font-mono font-medium">{car.odometer.toLocaleString()} كم</span></div>
                      <div><span className="text-slate-400">الوقود:</span> <span>{getFuelArabic(car.fuelLevel)}</span></div>
                      <div><span className="text-slate-400">التأمين:</span> <span className="text-[10px]">{car.insuranceType}</span></div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400">التسعيرة اليومية</p>
                      <p className="font-mono font-bold text-slate-900 text-base">{car.pricePerDay.toLocaleString()} <span className="text-xs text-slate-500">{getCurrencyArabic(car.currency)}</span></p>
                    </div>
                    <button
                      onClick={() => handleDeleteCar(car.id)}
                      className="text-red-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors"
                      title="حذف سيارة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* CURRENT TAB: SMART CAR RENTING WORKFLOW (5 STRICT STEPS) */}
      {currentTab === 'rental' && (
        <form onSubmit={handleCreateRentalContract} className="max-w-4xl mx-auto space-y-6" dir="rtl">
          
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-6 rounded-2xl text-white text-center shadow-lg">
            <Compass className="w-10 h-10 mx-auto mb-2 opacity-95 animate-spin-slow" />
            <h3 className="font-sans font-black text-lg">بوابة صقل العقد وحساب الممالك (5 خطوات صارمة)</h3>
            <p className="text-teal-50 text-xs">نظام استعلامي أمني مشترك صارم للتدقيق الشاحن للمركبات</p>
          </div>

          {/* STEP 1: SELECT VEHICLE */}
          <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-3">
            <h4 className="font-sans font-extrabold text-sm text-slate-800 flex items-center gap-2 border-b pb-2 text-teal-700">
              <span className="bg-slate-900 text-white w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold">1</span>
              الخطوة 1: اختيار المركبة المتاحة
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">اختر المركبة للزبون</label>
                <select
                  required
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs text-right font-semibold"
                >
                  <option value="">-- اختر سيارة --</option>
                  {storeVehicles.filter(v => v.status === 'available').map(car => (
                    <option key={car.id} value={car.id}>
                      {car.brand} {car.model} | لوحة: {car.plateNumber} ({car.pricePerDay} {getCurrencyArabic(car.currency)}/يوم)
                    </option>
                  ))}
                </select>
                {storeVehicles.filter(v => v.status === 'available').length === 0 && (
                  <p className="text-red-500 text-[10px] mt-1 font-bold">لا يوجد سيارات متاحة حالياً في مكتبك. يرجى تهيئة سيارة أو تصفية العهود.</p>
                )}
              </div>
              {selectedVehicle && (
                <div className="bg-slate-50 border p-3.5 rounded-xl text-xs space-y-1">
                  <p className="font-bold text-slate-700">التسعير المحسوب للسيارة المختارة:</p>
                  <p>العملة الأساسية: <strong className="text-slate-900">{getCurrencyArabic(selectedVehicle.currency)}</strong></p>
                  <p>السعر اليومي الافتراضي: <strong className="text-emerald-800 font-mono text-base">{selectedVehicle.pricePerDay} {getCurrencyArabic(selectedVehicle.currency)}</strong></p>
                  <p>العداد الحالي: <strong className="font-mono">{selectedVehicle.odometer} كم</strong></p>
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: CLIENT NATIONALITY TYPE */}
          <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-3">
            <h4 className="font-sans font-extrabold text-sm text-slate-800 flex items-center gap-2 border-b pb-2 text-teal-700">
              <span className="bg-slate-900 text-white w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold">2</span>
              الخطوة 2: تحديد نوع المستأجر وجنسيته
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">نوع وهوية العميل الشخصية</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <input 
                      type="radio" 
                      name="drType" 
                      checked={driverType === 'citizen'} 
                      onChange={() => {
                        setDriverType('citizen');
                        setDriverNationality("سوري");
                        setDriverIdNumber("");
                      }}
                    /> مواطن سوري (برقم وطني)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <input 
                      type="radio" 
                      name="drType" 
                      checked={driverType === 'foreigner'} 
                      onChange={() => {
                        setDriverType('foreigner');
                        setDriverNationality("");
                        setDriverIdNumber("");
                      }}
                    /> زائر أجنبي (بجواز سفر)
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {driverType === 'citizen' ? "الرقم الوطني السوري المكون من 11 رقماً" : "رقم جواز السفر الدولي"}
                </label>
                <input
                  type="text"
                  required
                  placeholder={driverType === 'citizen' ? "مثال: 01030045618" : "مثال: N00921820"}
                  value={driverIdNumber}
                  onChange={(e) => setDriverIdNumber(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs text-right font-mono"
                />
              </div>
            </div>
          </div>

          {/* STEP 3: OPTIONAL SMART DOCUMENT SCANNER */}
          <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-3">
            <h4 className="font-sans font-extrabold text-sm text-slate-800 flex items-center gap-2 border-b pb-2 text-teal-700">
              <span className="bg-slate-900 text-white w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold">3</span>
              الخطوة 3: التحقق والمسح الضوئي الذكي (اختياري)
            </h4>
            <div className="flex flex-col md:flex-row items-center gap-4">
              <div className="flex-1 space-y-1">
                <p className="text-xs text-slate-700 font-semibold">تأمين الكتابة المتطورة والموثقة:</p>
                <p className="text-slate-400 text-[11px]">يمكنك ملء الحقول يدوياً أو استخدام الكاميرا لمسح الهوية السورية/الجواز ضوئياً بواسطة الذكاء الاصطناعي لاستخراج الاسم والبيانات تلقائياً وحفظ الوقت!</p>
              </div>
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="w-full md:w-auto bg-slate-900 hover:bg-slate-805 text-white font-sans font-bold py-2.5 px-5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 border border-slate-800 shadow"
              >
                <Camera className="w-4 h-4 text-emerald-400 animate-pulse" />
                افتح كاميرا المسح الضوئي الذكي
              </button>
            </div>
          </div>

          {/* STEP 4: CO-DATABASE INCIDENT CHECK & MANDATORY DRIVER PROFILING */}
          {driverIdNumber && (
            <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-4">
              <h4 className="font-sans font-extrabold text-sm text-slate-800 flex items-center gap-2 border-b pb-2 text-teal-700">
                <span className="bg-slate-900 text-white w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold">4</span>
                الخطوة 4: الفحص الشرطي والتحقق أمنياً
              </h4>

              {/* WARNING BOX: If driver matches blacklist report - PILLAR 6 & Syrian specs */}
              {activeWarningsAgainstCheckedDriver.length > 0 ? (
                <div className="bg-[#FEF2F2] border-2 border-red-250 p-5 rounded-2xl text-right animate-none space-y-3">
                  <div className="flex items-center gap-2 text-red-800">
                    <ShieldAlert className="w-6 h-6 text-red-600 animate-bounce" />
                    <div>
                      <h4 className="font-sans font-extrabold text-base">تحذير أمني عالي المخاطر! الزبون مسجل في قائمة المخالفات الموحدة</h4>
                      <p className="text-xs text-red-700">تم تسجيل بلاغات سابقة ضد هذا المواطن/الزائر من مكاتب شريكة</p>
                    </div>
                  </div>
                  <div className="divide-y divide-red-200">
                    {activeWarningsAgainstCheckedDriver.map(warn => (
                      <div key={warn.id} className="pt-2 text-xs text-slate-800 space-y-1">
                        <p><strong>الجهة المبلغة:</strong> {warn.reportedByStoreName}</p>
                        <p><strong>تاريخ الواقعة:</strong> {warn.incidentDate}</p>
                        <p className="bg-white/80 p-2.5 border border-red-200/55 rounded-xl mt-1 text-red-950 font-medium">
                          <strong>مضمون البلاغ:</strong> {warn.details}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : currentCheckedDriverInSharedDb ? (
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-2 text-emerald-900 text-xs">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h5 className="font-sans font-bold text-sm">الزبون نظيف ومسجل مسبقاً في السجل الموحد</h5>
                    <p className="text-slate-400 text-[10px]">الاسم الموثق: {currentCheckedDriverInSharedDb.fullName} (رخصة: {currentCheckedDriverInSharedDb.licenseNumber})</p>
                  </div>
                </div>
              ) : (
                /* UNREGISTERED DRIVER: LOCK PROCESS & ENFORCE DRIVER SIGNUP */
                <div className="border border-amber-200 bg-amber-50/20 p-5 rounded-2xl space-y-4">
                  <div className="flex items-start gap-2.5 text-amber-850">
                    <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <h5 className="font-sans font-extrabold text-sm text-slate-800">هذا الزبون جديد بالكامل وغير مسجل بنظام السيارات الموحد</h5>
                      <p className="text-slate-400 text-[11px] mt-1 leading-relaxed">
                        يمنع نظام الفحص الشرطي بدمشق تأجير أي سيارة دون قيد المستأجر أولاً. يرجى تدوين وحفظ بياناته في السجل العام لفتح صلاحيات توقيع العقد.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-white p-4 rounded-xl border border-amber-100">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">الاسم الكامل للمستأجر</label>
                      <input
                        type="text"
                        placeholder="مثال: مروان فوزي الخطيب"
                        value={driverFullName}
                        onChange={(e) => setDriverFullName(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg p-2 text-xs text-right"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">الجنسية الحالية</label>
                      <input
                        type="text"
                        placeholder="مثال: سوري / لبناني / أردني"
                        value={driverNationality}
                        onChange={(e) => setDriverNationality(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg p-2 text-xs text-right"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">رقم رخصة القيادة</label>
                      <input
                        type="text"
                        placeholder="مثال: DL-29312"
                        value={driverLicense}
                        onChange={(e) => setDriverLicense(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg p-2 text-xs text-right"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">رقم الجوال الفعال للتواصل</label>
                      <input
                        type="text"
                        placeholder="مثال: +963-933-998877"
                        value={driverPhone}
                        onChange={(e) => setDriverPhone(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg p-2 text-xs text-right text-left"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRegisterDriverCentrally}
                    className="bg-amber-600 hover:bg-amber-500 text-white font-sans font-bold py-2 px-4 rounded-xl text-xs transition-all w-full md:w-auto"
                  >
                    تسجيل وتفعيل السائق في السجل العام
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: CONTRACT DETAILS & FINANCE CALCULATIONS */}
          {selectedVehicleId && driverIdNumber && currentCheckedDriverInSharedDb && (
            <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-4">
              <h4 className="font-sans font-extrabold text-sm text-slate-800 flex items-center gap-2 border-b pb-2 text-teal-700">
                <span className="bg-slate-900 text-white w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold">٥</span>
                الخطوة ٥: تفاصيل العقد وقراءة المؤشرات والجانب المالي ثابت الصرف
              </h4>

              {/* Rental Dates */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">من تاريخ</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full border p-1.5 rounded" />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">الوقت</label>
                  <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full border p-1.5 rounded" />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">إلى تاريخ</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full border p-1.5 rounded" />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">الوقت</label>
                  <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full border p-1.5 rounded" />
                </div>
              </div>

              {/* Mandatory Fuel & Mileage Entry at sign up */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t pt-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">مستوى الوقود (البنزين الفعلي بالخزان حالياً) <span className="text-red-500">*</span></label>
                  <select
                    required
                    value={startFuelLevel}
                    onChange={(e) => setStartFuelLevel(e.target.value as any)}
                    className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-right font-bold focus:border-teal-500 focus:outline-none"
                  >
                    <option value="1/4">ربع خزان (١/٤)</option>
                    <option value="1/2">نصف خزان (١/٢)</option>
                    <option value="3/4">ثلاثة أرباع الخزان (٣/٤)</option>
                    <option value="Full">خزان ممتلئ بالكامل (Full)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">عدد الكيلومترات الحالي بالعداد (المسافة الفاوة) <span className="text-red-500">*</span></label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={startOdometer}
                    onChange={(e) => setStartOdometer(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-right font-mono font-bold focus:border-teal-500 focus:outline-none"
                    placeholder="مثال: ١٤٢٠٠"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">يجب تسجيل قراءة لوحة القيادة الفعلية لإتمام العقد وضمان حق مكتب التأجير عند الإرجاع.</p>
                </div>
              </div>

              {/* Currency choices */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t pt-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عملة السداد الفعلية</label>
                  <select
                    value={paymentCurrency}
                    onChange={(e) => setPaymentCurrency(e.target.value as Currency)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-right font-bold focus:border-teal-500 focus:outline-none"
                  >
                    <option value="USD">دولار أمريكي (دولار)</option>
                    <option value="EUR">يورو (يورو)</option>
                    <option value="SYP">ليرة سورية (ل.س)</option>
                    <option value="TRY">ليرة تركية (TRY)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">سعر الصرف اللحظي</label>
                  <input
                    type="number"
                    step="any"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    readOnly={paymentCurrency === "USD" || paymentCurrency === "EUR"}
                    className={`w-full border rounded-lg p-2 text-xs text-right font-mono font-bold ${
                      paymentCurrency === "USD" || paymentCurrency === "EUR"
                        ? "bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed"
                        : "border-slate-300 focus:border-teal-500 focus:outline-none"
                    }`}
                  />
                  {(paymentCurrency === "USD" || paymentCurrency === "EUR") ? (
                    <p className="text-[10px] text-red-500 font-bold mt-1">سعر الصرف الموحد ثابت ومغلق للدولار واليورو تيسيراً للحسابات التشغيلية.</p>
                  ) : (
                    <p className="text-[9px] text-slate-400 mt-0.5">عدد الوحدات من عملة الدفع مقابل ١ لعملة السيارة ({selectedVehicle?.currency})</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">مبلغ الخصم (بعملة الدفع)</label>
                  <input
                    type="number"
                    value={discountVal}
                    onChange={(e) => setDiscountVal(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-right font-mono focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Deposit and metadata */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t pt-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">مبلغ التأمين المسترد (الوديعة الضامنة)</label>
                  <input
                    type="number"
                    value={secDeposit}
                    onChange={(e) => setSecDeposit(Number(e.target.value))}
                    className="w-full border rounded p-2 text-right font-mono focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">طريقة الدفع</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full border rounded p-2 text-right font-semibold focus:border-teal-500 focus:outline-none"
                  >
                    <option value="cash">نقداً (كاش)</option>
                    <option value="transfer">حوالة مصرفية أو مكتب هرم للتحويل</option>
                    <option value="office_credit">قيد ذمة مالية على المكتب</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">حالة الدفع للعقد</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as any)}
                    className="w-full border rounded p-2 text-right font-semibold focus:border-teal-500 focus:outline-none"
                  >
                    <option value="paid">مدفوع كامل</option>
                    <option value="partially_paid">مدفوع جزئي</option>
                    <option value="unpaid">غير مدفوع</option>
                  </select>
                </div>
              </div>

              {/* Financial calculations breakdown summary */}
              <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 space-y-2 mt-4" dir="rtl">
                <h5 className="font-sans font-bold text-sm text-emerald-400 pb-1.5 border-b border-white/10 flex justify-between">
                  <span>الفاتورة وتفاصيل السداد</span>
                  <span>مدة التأجير: {calculatedDays} أيام</span>
                </h5>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <span className="text-slate-400">سعر السيارة الفرعي اليومي:</span>
                    <p className="font-bold font-mono text-slate-100">{basePricePerDay} {getCurrencyArabic(selectedVehicle?.currency || "")}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">المجموع الفرعي (بعملة الدفع):</span>
                    <p className="font-bold font-mono text-slate-100">{calculatedSubtotal.toLocaleString()} {getCurrencyArabic(paymentCurrency)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 animate-none">الخصم الممنوح:</span>
                    <p className="font-bold font-mono text-slate-100 text-amber-400">{discountVal.toLocaleString()} {getCurrencyArabic(paymentCurrency)}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center bg-white/5 p-3 rounded-xl border border-white/10 mt-3 pt-3">
                  <div>
                    <span className="text-slate-400 text-xs">مبلغ التأمين المحجوز:</span>
                    <p className="font-bold text-slate-100 font-mono">{secDeposit} {getCurrencyArabic(paymentCurrency)}</p>
                  </div>
                  <div className="text-left">
                    <span className="text-emerald-400 text-xs font-bold">المجموع الإجمالي النهائي للسداد:</span>
                    <p className="text-2xl font-black text-white font-mono">{calculatedTotalAmount.toLocaleString()} <span className="text-xs text-emerald-400">{getCurrencyArabic(paymentCurrency)}</span></p>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-sans font-extrabold py-3 rounded-xl text-sm shadow-md transition-all mt-4"
              >
                تأكيد وتوقيع العقد وحجز السيارة
              </button>
            </div>
          )}

        </form>
      )}

      {/* CURRENT TAB: CLOSE CONTRACTS AND CHECKOUT (إرجاع وتسوية) */}
      {currentTab === 'returns' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="font-sans font-extrabold text-sm text-slate-850 flex items-center gap-1.5 border-b pb-2 text-teal-700">
              <CheckCircle2 className="w-5 h-5" /> إنهاء العقد والتسوية المالية للمركبة العائدة
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">اختر عقد التأجير الساري المفتوح</label>
                <select
                  value={selectedReturnContractId}
                  onChange={(e) => {
                    setSelectedReturnContractId(e.target.value);
                    const con = contracts.find(car => car.id === e.target.value);
                    if (con) {
                      setReturnOdometer(con.startOdometer + 450); // Set baseline returns counter!
                    }
                  }}
                  className="w-full border border-slate-300 rounded-xl p-2.5 font-semibold text-right"
                >
                  <option value="">-- اختر العقد النشط لإغلاقه --</option>
                  {activeRentContracts.map(c => (
                    <option key={c.id} value={c.id}>
                      #{c.id.slice(-6)} - سيارة: {c.vehicleDetails.brand} {c.vehicleDetails.model} ({c.driverDetails.fullName})
                    </option>
                  ))}
                </select>
              </div>

              {selectedReturnContractId && (
                (() => {
                  const con = contracts.find(c => c.id === selectedReturnContractId);
                  if (!con) return null;
                  return (
                    <div className="bg-slate-50 border p-3 rounded-xl">
                      <p className="font-bold text-slate-700">بيانات المغادرة والعهد:</p>
                      <p>السائق: <strong>{con.driverDetails.fullName}</strong></p>
                      <p>رقم اللوحة: <strong className="font-mono">{con.vehicleDetails.plateNumber}</strong></p>
                      <p>عداد المسافة عند الخروج: <strong className="font-mono">{con.startOdometer} كم</strong></p>
                      <p>وقود الخروج: <strong>{getFuelArabic(con.startFuelLevel)}</strong></p>
                      <p>مبلغ التأمين المحجوز: <strong className="font-mono text-emerald-800">{con.securityDeposit} {getCurrencyArabic(con.paymentCurrency)}</strong></p>
                    </div>
                  );
                })()
              )}
            </div>

            {selectedReturnContractId && (
              <form onSubmit={handleReturnCarCheckout} className="space-y-4 border-t pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">قراءة عداد السيارة الجديد (KM) عند الاستلام</label>
                    <input
                      type="number"
                      required
                      value={returnOdometer}
                      onChange={(e) => setReturnOdometer(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded-lg p-2 text-right font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">حالة الوقود الفعلية عند الاستلام</label>
                    <select
                      value={returnFuelLevel}
                      onChange={(e) => setReturnFuelLevel(e.target.value as any)}
                      className="w-full border border-slate-300 rounded-lg p-2 text-right font-bold"
                    >
                      <option value="1/4">ربع خزان (١/٤)</option>
                      <option value="1/2">نصف خزان (١/٢)</option>
                      <option value="3/4">ثلاثة أرباع خزان (٣/٤)</option>
                      <option value="Full">خزان ممتلئ بالكامل (Full)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">رسوم إضافية للاكتشاف (تأخير / أضرار / نقص وقود)</label>
                    <input
                      type="number"
                      value={penaltyFee}
                      onChange={(e) => setPenaltyFee(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded-lg p-2 text-right font-mono text-red-700"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">تفاصيل ومسببات الرسوم الإضافية</label>
                    <input
                      type="text"
                      placeholder="مثال: تأخير ساعتين وخدوش في الصدام الأيمن"
                      value={penaltyDetails}
                      onChange={(e) => setPenaltyDetails(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-2 text-right"
                    />
                  </div>
                </div>

                {/* Secure Settlement calculation box */}
                {(() => {
                  const con = contracts.find(c => c.id === selectedReturnContractId);
                  if (!con) return null;
                  const refund = con.securityDeposit - penaltyFee;
                  return (
                    <div className="bg-slate-900 text-white p-4 rounded-xl text-xs space-y-2 mt-4">
                      <p className="font-bold text-emerald-400 border-b border-white/10 pb-1">موجز التسوية المالية الفورية:</p>
                      <div className="flex justify-between items-center text-sm">
                        <span>مبلغ التأمين المغادر الأصلي:</span>
                        <span className="font-mono">{con.securityDeposit} {getCurrencyArabic(con.paymentCurrency)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm text-red-400">
                        <span>الرسوم المقتطعة المخصومة:</span>
                        <span className="font-mono">-{penaltyFee} {getCurrencyArabic(con.paymentCurrency)}</span>
                      </div>
                      <div className="flex justify-between items-center text-base pt-2 border-t border-dashed border-white/15">
                        <span className="font-bold text-emerald-400">الباقي المستحق للزبون (استرداد):</span>
                        <span className="font-mono font-black text-rose-350 bg-slate-800 px-3 py-1 rounded border border-white/10">
                          {refund} {getCurrencyArabic(con.paymentCurrency)}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                <button
                  type="submit"
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-sans font-bold py-2.5 rounded-xl text-sm transition-all shadow"
                >
                  تسجيل إغلاق العقد النهائي ودمج السيارة بالأسطول
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TRIGGER: SMART SCANNER DIALOG MODAL ON CAMERA ACTIVE */}
      {showScanner && (
        <ScannerModal
          onClose={() => setShowScanner(false)}
          onScanComplete={(parsed) => {
            setDriverFullName(parsed.fullName);
            setDriverIdNumber(parsed.idNumber);
            setDriverNationality(parsed.nationality);
            setDriverType(parsed.type);
            alert(`تم المسح بنجاح!
المستخرج: ${parsed.fullName}
الرقم: ${parsed.idNumber}
الدولة: ${parsed.nationality}`);
          }}
        />
      )}

    </div>
  );
}
