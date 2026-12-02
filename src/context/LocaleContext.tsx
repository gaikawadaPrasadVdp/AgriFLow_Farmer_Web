'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type LocaleCode = 'en' | 'te' | 'hi';

const LOCALE_STORAGE_KEY = 'agriflow_farmer_locale';

const DICTIONARY: Record<LocaleCode, Record<string, string>> = {
  en: {
    brandName: 'Sri Siva Sai Seeds',
    brandSub: 'AgriFlow Farmer Portal',
    navHome: 'Dashboard',
    navCrops: 'My Crops',
    navSeeds: 'Buy Seeds',
    navWarehouses: 'Warehouses',
    navGrain: 'Grain Sales',
    navTransactions: 'Ledger',
    navNotifications: 'Alerts',
    navAccount: 'Profile & KYC',
    navSettings: 'Security',
    logout: 'Sign Out',
    goodMorning: 'Good morning',
    goodAfternoon: 'Good afternoon',
    goodEvening: 'Good evening',
    quickActions: 'Quick Actions',
    buySeedsAction: 'Buy Seeds',
    grainSalesAction: 'Grain Sales',
    addCrop: 'Register Crop',
    myOrders: 'My Orders',
    bookStorage: 'Book Storage',
    yourFields: 'Your Fields',
    seeAll: 'See all',
    viewAll: 'View all',
    todaysMandiPrices: "Today's Mandi Prices",
    recentOrdersBookings: 'Recent Orders & Bookings',
    signInHeading: 'Farmer Sign In',
    signInSub: 'Enter your registered mobile number and password to access your farm portal.',
    mobileLabel: 'Registered Mobile Number',
    passwordLabel: 'Password',
    forgotPasswordLink: 'Forgot Password?',
    loginBtn: 'Sign In to Farmer Portal',
    browseSeeds: 'Certified Seed Catalog',
    purchaseHistory: 'My Purchase Orders',
    purchase: 'Order Seeds',
    preferredPickupDate: 'Preferred Pickup Date',
    payAtWarehouse: 'Pay at Warehouse',
    payAtWarehouseDesc: 'Amount will be settled when you collect your certified seeds at the warehouse.',
    purchaseSuccessful: 'Order Placed Successfully!',
    downloadInvoice: 'Download Invoice PDF',
    cropsAndCycles: 'My Crops & Field Management',
    farmVisits: 'Agronomist Visits',
    sowing: 'Sowing',
    growing: 'Growing',
    maturity: 'Maturity',
    harvest: 'Harvest',
    storageHubs: 'Storage Hubs & Warehouses',
    myBookings: 'My Slot Bookings',
    languageLabel: 'Language',
    grainSalesTitle: 'Grain Sales & Mandi Trading',
    submitSellingOffer: 'Submit Selling Offer',
    yieldEstimator: 'Yield & Revenue Estimator',
    myGrainOffers: 'My Grain Offers',
    liveMandiBenchmarks: 'Live Mandi Benchmarks',
    bookSlot: 'Book Slot',
    financialLedger: 'Financial Ledger & Payouts',
    downloadReceipt: 'Receipt PDF',
    notificationsTitle: 'Alerts & Updates',
    markAllRead: 'Mark All Read',
    profileKycTitle: 'My Profile, Farm & Bank KYC',
    requestBankChange: 'Request Bank Account Change',
    editProfileDetails: 'Edit Details',
    settingsTitle: 'Security & App Preferences',
    changePasswordHeading: 'Change Account Password',
    darkModeLabel: 'Appearance Mode',
    pushAlertsLabel: 'Browser Push Notifications',
    editCropStage: 'Update Stage',
    markHarvestReady: 'Mark Harvest Ready',
    closeCrop: 'Close Crop',
    farmerIdLabel: 'Farmer ID',
  },
  te: {
    brandName: 'శ్రీ శివ సాయి సీడ్స్',
    brandSub: 'అగ్రిఫ్లో రైతు పోర్టల్',
    navHome: 'హోమ్',
    navCrops: 'పంటలు',
    navSeeds: 'విత్తనాలు కొనండి',
    navWarehouses: 'గిడ్డంగులు',
    navGrain: 'ధాన్యం అమ్మకాలు',
    navTransactions: 'లావాదేవీలు',
    navNotifications: 'హెచ్చరికలు',
    navAccount: 'ఖాతా & KYC',
    navSettings: 'భద్రత',
    logout: 'లాగ్ అవుట్',
    goodMorning: 'శుభోదయం',
    goodAfternoon: 'శుభ మధ్యాహ్నం',
    goodEvening: 'శుభ సాయంత్రం',
    quickActions: 'త్వరిత చర్యలు',
    buySeedsAction: 'విత్తనాలు కొనండి',
    grainSalesAction: 'ధాన్యం అమ్మకాలు',
    addCrop: 'పంట జోడించండి',
    myOrders: 'నా ఆర్డర్లు',
    bookStorage: 'స్లాట్ బుక్ చేయండి',
    yourFields: 'మీ పొలాలు',
    seeAll: 'అన్నీ చూడండి',
    viewAll: 'అన్నీ చూడండి',
    todaysMandiPrices: 'నేటి మండి ధరలు',
    recentOrdersBookings: 'ఇటీవలి ఆర్డర్లు & బుకింగ్‌లు',
    signInHeading: 'రైతు సైన్ ఇన్',
    signInSub: 'మీ పొలం పోర్టల్ కోసం నమోదిత మొబైల్ నంబర్ మరియు పాస్‌వర్డ్ నమోదు చేయండి.',
    mobileLabel: 'మొబైల్ నంబర్',
    passwordLabel: 'పాస్‌వర్డ్',
    forgotPasswordLink: 'పాస్‌వర్డ్ మర్చిపోయారా?',
    loginBtn: 'లాగిన్ చేయండి',
    browseSeeds: 'విత్తనాలు చూడండి',
    purchaseHistory: 'కొనుగోలు చరిత్ర',
    purchase: 'విత్తనాలు ఆర్డర్ చేయండి',
    preferredPickupDate: 'నచ్చిన పికప్ తేదీ',
    payAtWarehouse: 'గిడ్డంగిలో చెల్లించండి',
    payAtWarehouseDesc: 'విత్తనాలు తీసుకున్నప్పుడు గిడ్డంగిలో మొత్తం చెల్లించబడుతుంది.',
    purchaseSuccessful: 'కొనుగోలు విజయవంతమైంది!',
    downloadInvoice: 'ఇన్వాయిస్ PDF డౌన్‌లోడ్',
    cropsAndCycles: 'పంటలు & చక్రాలు',
    farmVisits: 'పొలం తనిఖీలు',
    sowing: 'విత్తడం',
    growing: 'పెరుగుదల',
    maturity: 'పక్వత',
    harvest: 'కోత',
    storageHubs: 'గిడ్డంగి కేంద్రాలు',
    myBookings: 'నా స్లాట్ బుకింగ్‌లు',
    languageLabel: 'భాష',
    grainSalesTitle: 'ధాన్యం అమ్మకాలు & మండి ట్రేడింగ్',
    submitSellingOffer: 'అమ్మకం ఆఫర్ పంపండి',
    yieldEstimator: 'దిగుబడి & ఆదాయ అంచనా',
    myGrainOffers: 'నా ధాన్యం ఆఫర్లు',
    liveMandiBenchmarks: 'నేటి మండి ధరలు',
    bookSlot: 'స్లాట్ బుక్ చేయండి',
    financialLedger: 'ఆర్థిక ఖాతా & చెల్లింపులు',
    downloadReceipt: 'రసీదు PDF',
    notificationsTitle: 'హెచ్చరికలు & అప్‌డేట్లు',
    markAllRead: 'అన్నీ చదివినట్లు గుర్తించు',
    profileKycTitle: 'నా ప్రొఫైల్, పొలం & బ్యాంక్ KYC',
    requestBankChange: 'బ్యాంక్ ఖాతా మార్పు అభ్యర్థన',
    editProfileDetails: 'వివరాలు సవరించండి',
    settingsTitle: 'భద్రత & యాప్ సెట్టింగ్స్',
    changePasswordHeading: 'పాస్‌వర్డ్ మార్చండి',
    darkModeLabel: 'థీమ్ మోడ్',
    pushAlertsLabel: 'బ్రౌజర్ పుష్ నోటిఫికేషన్లు',
    editCropStage: 'దశను అప్‌డేట్ చేయండి',
    markHarvestReady: 'కోతకు సిద్ధం',
    closeCrop: 'పంట మూసివేయండి',
    farmerIdLabel: 'రైతు ID',
  },
  hi: {
    brandName: 'श्री शिवा साई सीड्स',
    brandSub: 'एग्रीफ्लो किसान पोर्टल',
    navHome: 'डैशबोर्ड',
    navCrops: 'मेरी फसलें',
    navSeeds: 'बीज खरीदें',
    navWarehouses: 'गोदाम बुकिंग',
    navGrain: 'अनाज बिक्री',
    navTransactions: 'लेन-देन',
    navNotifications: 'अलर्ट',
    navAccount: 'प्रोफ़ाइल व KYC',
    navSettings: 'सुरक्षा',
    logout: 'लॉग आउट',
    goodMorning: 'शुभ प्रभात',
    goodAfternoon: 'शुभ दोपहर',
    goodEvening: 'शुभ संध्या',
    quickActions: 'त्वरित कार्य',
    buySeedsAction: 'बीज खरीदें',
    grainSalesAction: 'अनाज बिक्री',
    addCrop: 'फसल जोड़ें',
    myOrders: 'मेरे ऑर्डर',
    bookStorage: 'गोदाम बुक करें',
    yourFields: 'आपके खेत',
    seeAll: 'सभी देखें',
    viewAll: 'सभी देखें',
    todaysMandiPrices: 'आज के मंडी भाव',
    recentOrdersBookings: 'हाल के ऑर्डर और बुकिंग',
    signInHeading: 'किसान साइन इन',
    signInSub: 'अपने किसान पोर्टल के लिए पंजीकृत मोबाइल नंबर और पासवर्ड दर्ज करें।',
    mobileLabel: 'पंजीकृत मोबाइल नंबर',
    passwordLabel: 'पासवर्ड',
    forgotPasswordLink: 'पासवर्ड भूल गए?',
    loginBtn: 'लॉग इन करें',
    browseSeeds: 'बीज देखें',
    purchaseHistory: 'खरीद इतिहास',
    purchase: 'बीज ऑर्डर करें',
    preferredPickupDate: 'पसंदीदा उठाने की तारीख',
    payAtWarehouse: 'गोदाम पर भुगतान करें',
    payAtWarehouseDesc: 'जब आप गोदाम से बीज लेंगे तो राशि ली जाएगी।',
    purchaseSuccessful: 'ऑर्डर सफलतापूर्वक दर्ज!',
    downloadInvoice: 'चालान PDF डाउनलोड',
    cropsAndCycles: 'फसलें और चक्र',
    farmVisits: 'खेत निरीक्षण',
    sowing: 'बुवाई',
    growing: 'बढ़वार',
    maturity: 'पकना',
    harvest: 'कटाई',
    storageHubs: 'गोदाम केंद्र',
    myBookings: 'मेरी स्लॉट बुकिंग',
    languageLabel: 'भाषा',
    grainSalesTitle: 'अनाज बिक्री और मंडी व्यापार',
    submitSellingOffer: 'बिक्री प्रस्ताव भेजें',
    yieldEstimator: 'उपज और आय अनुमान',
    myGrainOffers: 'मेरे अनाज प्रस्ताव',
    liveMandiBenchmarks: 'लाइव मंडी भाव',
    bookSlot: 'स्लॉट बुक करें',
    financialLedger: 'वित्तीय खाता और भुगतान',
    downloadReceipt: 'रसीद PDF',
    notificationsTitle: 'अलर्ट और अपडेट',
    markAllRead: 'सभी पढ़े हुए चिह्नित करें',
    profileKycTitle: 'मेरी प्रोफ़ाइल, खेत व बैंक KYC',
    requestBankChange: 'बैंक खाता बदलाव अनुरोध',
    editProfileDetails: 'विवरण संपादित करें',
    settingsTitle: 'सुरक्षा और ऐप प्राथमिकताएं',
    changePasswordHeading: 'खाता पासवर्ड बदलें',
    darkModeLabel: 'थीम मोड',
    pushAlertsLabel: 'ब्राउज़र पुश सूचनाएं',
    editCropStage: 'चरण अपडेट करें',
    markHarvestReady: 'कटाई के लिए तैयार',
    closeCrop: 'फसल बंद करें',
    farmerIdLabel: 'किसान ID',
  },
};

interface LocaleContextType {
  locale: LocaleCode;
  setLocale: (lang: LocaleCode) => void;
  t: (key: string) => string;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>('en');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(LOCALE_STORAGE_KEY) : null;
    if (saved === 'en' || saved === 'te' || saved === 'hi') {
      setLocaleState(saved);
    }
  }, []);

  const setLocale = (lang: LocaleCode) => {
    setLocaleState(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, lang);
    }
  };

  const t = (key: string): string => DICTIONARY[locale]?.[key] || DICTIONARY.en[key] || key;

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return ctx;
}
