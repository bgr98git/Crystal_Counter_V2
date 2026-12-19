import type { UiLocale } from '../types/models';

export interface AboutTeamMember {
  id: string;
  initials: string;
  name: string;
  role: string;
  bio: Record<UiLocale, string>;
}

export interface AboutContactInfo {
  email: string;
  phone: string;
  location: string;
  feedbackSubject: string;
}

export interface AboutConfig {
  mascotSrc: string;
  team: AboutTeamMember[];
  contact: AboutContactInfo;
  techBadges: string[];
}

/**
 * Edit team members and contact details here.
 */
export const ABOUT_CONFIG: AboutConfig = {
  mascotSrc: '/assets/aistudio/image_a98bb75d.png',
  team: [
    {
      id: 'member-1',
      initials: 'T1',
      name: 'Team Member 1',
      role: 'Founder and Developer',
      bio: {
        en: 'Leading the product vision and building simple tools for everyday shopkeepers.',
        hi: 'प्रोडक्ट विज़न का नेतृत्व और रोज़मर्रा के दुकानदारों के लिए सरल टूल बनाना।',
        gu: 'પ્રોડક્ટ વિઝનનું નેતૃત્વ અને રોજિંદા દુકાનદારો માટે સરળ સાધનો બનાવવા.',
      },
    },
    {
      id: 'member-2',
      initials: 'T2',
      name: 'Team Member 2',
      role: 'AI and Backend',
      bio: {
        en: 'Working on multilingual voice understanding, billing logic, and reliable backend services.',
        hi: 'बहुभाषी वॉइस समझ, बिलिंग लॉजिक और भरोसेमंद बैकएंड सेवाओं पर कार्य।',
        gu: 'બહુભાષી વોઇસ સમજ, બિલિંગ લોજિક અને વિશ્વસનીય બેકએન્ડ સેવાઓ પર કાર્ય.',
      },
    },
    {
      id: 'member-3',
      initials: 'T3',
      name: 'Team Member 3',
      role: 'UI and UX',
      bio: {
        en: 'Designing a warm, readable digital Bahi Khata experience for desktop and mobile.',
        hi: 'डेस्कटॉप और मोबाइल के लिए सरल, साफ़ और भरोसेमंद डिजिटल बही खाता डिज़ाइन करना।',
        gu: 'ડેસ્કટોપ અને મોબાઇલ માટે સરળ, સ્પષ્ટ અને વિશ્વસનીય ડિજિટલ બહી ખાતા ડિઝાઇન કરવું.',
      },
    },
  ],
  contact: {
    email: 'hello@crystalcounter.example',
    phone: '+91 00000 00000',
    location: 'India (Placeholder Address)',
    feedbackSubject: 'Feedback for Crystal Counter',
  },
  techBadges: [
    'Google Gemini AI',
    'Firebase Authentication & Firestore',
    'React & Vite',
    'Node.js Server',
    'PDF Generation',
    'Web Speech & Gemini Text-to-Speech',
  ],
};

export interface AboutFeatureItem {
  id:
    | 'voice_billing'
    | 'gst_bill'
    | 'udhar_book'
    | 'udhar_chitthi'
    | 'pdf_print'
    | 'voice_announce'
    | 'dashboard'
    | 'products'
    | 'multilingual';
  title: string;
  description: string;
}

export interface AboutStepItem {
  id: 'speak' | 'understand' | 'approve' | 'payment' | 'ledger';
  title: string;
  description: string;
}

export interface AboutAudienceItem {
  id: 'kirana' | 'general' | 'retail' | 'non_typing';
  title: string;
  description: string;
}

export interface AboutLocaleContent {
  navBackToLogin: string;
  heroTitle: string;
  heroTagline: string;
  heroGreeting: string;
  heroDescription: string;
  ctaStartBilling: string;
  ctaSeeFeatures: string;

  problemTitle: string;
  problemBody: string;
  solutionTitle: string;
  solutionBody: string;

  featuresTitle: string;
  featuresSubtitle: string;
  features: AboutFeatureItem[];

  howTitle: string;
  howSubtitle: string;
  steps: AboutStepItem[];

  whoTitle: string;
  whoSubtitle: string;
  audiences: AboutAudienceItem[];

  techTitle: string;
  techSubtitle: string;

  teamTitle: string;
  teamSubtitle: string;

  visionTitle: string;
  visionQuote: string;

  contactTitle: string;
  contactSubtitle: string;
  contactEmailLabel: string;
  contactPhoneLabel: string;
  contactLocationLabel: string;
  sendFeedbackButton: string;
  feedbackNameLabel: string;
  feedbackNamePlaceholder: string;
  feedbackMessageLabel: string;
  feedbackMessagePlaceholder: string;
  feedbackEmptyError: string;
  feedbackReadyTitle: string;
  feedbackReadyNote: string;
  openEmailAppButton: string;
  copyMessageButton: string;
  copiedLabel: string;
  copyLabel: string;
  openMapLabel: string;

  footerLine: string;
}

/**
 * All About Us page text in EN / HI / GU in one place for easy editing.
 */
export const ABOUT_TRANSLATIONS: Record<UiLocale, AboutLocaleContent> = {
  en: {
    navBackToLogin: 'Back to Login',
    heroTitle: 'Crystal Counter',
    heroTagline: 'Just Speak, and Your Shop Accounts Are Managed Automatically!',
    heroGreeting: 'Namaste! Welcome to your digital munim ji',
    heroDescription:
      'A simple, voice-powered billing and digital Bahi Khata workspace crafted for everyday Indian shops.',
    ctaStartBilling: 'Start Billing',
    ctaSeeFeatures: 'See Features',

    problemTitle: 'The Problem',
    problemBody:
      'Small shopkeepers lose time typing bills during rush hours and track Udhar in paper notebooks, where entries get lost, disputed or forgotten.',
    solutionTitle: 'Our Solution',
    solutionBody:
      'Speak in Gujarati, Hindi or English, and AI creates the bill, updates the customer ledger and tracks Udhar automatically.',

    featuresTitle: 'Key Features',
    featuresSubtitle: 'Everything a local shop needs for daily billing and customer Udhar records.',
    features: [
      {
        id: 'voice_billing',
        title: 'AI Voice Billing',
        description: 'Speak naturally in Gujarati, Hindi, English, or a mix to build a bill in seconds.',
      },
      {
        id: 'gst_bill',
        title: 'Automatic Bill with 5% GST',
        description: 'Calculates taxable value, CGST 2.5%, SGST 2.5%, and round-off automatically.',
      },
      {
        id: 'udhar_book',
        title: 'Digital Udhar Book (Bahi Khata)',
        description: 'Keeps every customer credit balance and payment history organized in one ledger.',
      },
      {
        id: 'udhar_chitthi',
        title: 'Udhar Chitthi & Reminder Letters',
        description: 'Generate Bahi Khata style credit slips and polite reminder letters in EN, HI, or GU.',
      },
      {
        id: 'pdf_print',
        title: 'PDF Download & Print',
        description: 'Save A4 or 80mm thermal receipts and print bills clearly for your customers.',
      },
      {
        id: 'voice_announce',
        title: 'Voice Announcements',
        description: 'Soundbox-style chime and voice confirmation when bills or payments are saved.',
      },
      {
        id: 'dashboard',
        title: 'Dashboard & Daily Summary',
        description: 'Review today’s sales, cash/UPI/Udhar split, GST totals, and recent transactions.',
      },
      {
        id: 'products',
        title: 'Product & Stock Management',
        description: 'Manage shop items, prices, aliases, units, and available stock levels easily.',
      },
      {
        id: 'multilingual',
        title: 'Multilingual (EN / HI / GU)',
        description: 'Switch the interface and voice announcements seamlessly between English, Hindi, and Gujarati.',
      },
    ],

    howTitle: 'How It Works',
    howSubtitle: 'Five simple steps from spoken order to updated shop ledger.',
    steps: [
      {
        id: 'speak',
        title: 'Shopkeeper speaks',
        description: 'Tap the mic and say the customer name, items, or payment in your language.',
      },
      {
        id: 'understand',
        title: 'AI understands',
        description: 'Detects products, quantities, customer name, and payment words accurately.',
      },
      {
        id: 'approve',
        title: 'Bill is shown for approval',
        description: 'Review quantities, prices, and totals before saving anything.',
      },
      {
        id: 'payment',
        title: 'Payment is chosen',
        description: 'Select Cash, UPI, or Udhar (with optional promise-to-pay date).',
      },
      {
        id: 'ledger',
        title: 'Ledger & records update automatically',
        description: 'Stock, customer Udhar balance, daily summary, and receipts stay in sync.',
      },
    ],

    whoTitle: 'Who It Is For',
    whoSubtitle: 'Built for everyday local businesses across India.',
    audiences: [
      {
        id: 'kirana',
        title: 'Kirana Stores',
        description: 'Fast billing for daily staples, grains, oils, and regular household customers.',
      },
      {
        id: 'general',
        title: 'General Stores',
        description: 'Quickly handle mixed baskets, packaged goods, and repeat credit accounts.',
      },
      {
        id: 'retail',
        title: 'Small Retailers',
        description: 'Keep clean digital bills, GST summaries, and printable receipts without complex software.',
      },
      {
        id: 'non_typing',
        title: 'Shopkeepers Uncomfortable Typing',
        description: 'Speak in your own language instead of searching and typing on small keyboards.',
      },
    ],

    techTitle: 'Technology',
    techSubtitle: 'Built with reliable, modern web and voice technologies.',

    teamTitle: 'Our Team',
    teamSubtitle: 'Edit names, roles, and descriptions anytime in src/config/aboutConfig.ts.',

    visionTitle: 'Our Vision',
    visionQuote: 'To bring simple, voice-powered digital accounting to every local shop in India.',

    contactTitle: 'Contact & Feedback',
    contactSubtitle: 'Have a suggestion or question? Click a contact card below or write your feedback.',
    contactEmailLabel: 'Email',
    contactPhoneLabel: 'Phone',
    contactLocationLabel: 'Location',
    sendFeedbackButton: 'Send feedback',
    feedbackNameLabel: 'Your Name or Email (optional)',
    feedbackNamePlaceholder: 'e.g. Ramesh Patel / ramesh@example.com',
    feedbackMessageLabel: 'Feedback Message *',
    feedbackMessagePlaceholder: 'Share your suggestion, issue, or question...',
    feedbackEmptyError: 'Please write a short feedback message first.',
    feedbackReadyTitle: 'Feedback ready to send',
    feedbackReadyNote: 'If your email app did not open automatically, click below or copy your message to send it manually.',
    openEmailAppButton: 'Open Email App',
    copyMessageButton: 'Copy Message',
    copiedLabel: 'Copied',
    copyLabel: 'Copy',
    openMapLabel: 'Open in Maps',

    footerLine: "Built with love for India's shopkeepers - Powered by Crystal Counter",
  },
  hi: {
    navBackToLogin: 'लॉग इन पर लौटें',
    heroTitle: 'Crystal Counter',
    heroTagline: 'बस बोलिए, और आपकी दुकान का हिसाब अपने-आप संभल जाएगा!',
    heroGreeting: 'नमस्ते! आपके डिजिटल मुनीम जी में स्वागत है',
    heroDescription:
      'भारत के रोज़मर्रा के दुकानदारों के लिए बनाया गया सरल, वॉइस-पावर्ड बिलिंग और डिजिटल बही खाता।',
    ctaStartBilling: 'बिलिंग शुरू करें',
    ctaSeeFeatures: 'फीचर्स देखें',

    problemTitle: 'समस्या',
    problemBody:
      'भीड़ के समय छोटे दुकानदारों का बिल टाइप करने में समय बर्बाद होता है और उधार कागज़ की कॉपियों में लिखा जाता है, जहाँ हिसाब खो जाता है, भूल जाता है या विवाद होता है।',
    solutionTitle: 'हमारा समाधान',
    solutionBody:
      'गुजराती, हिंदी या अंग्रेज़ी में बोलिए, और AI अपने-आप बिल बनाता है, ग्राहक का खाता अपडेट करता है और उधार का हिसाब रखता है।',

    featuresTitle: 'मुख्य फीचर्स',
    featuresSubtitle: 'दुकान की रोज़ की बिलिंग और उधार बही के लिए हर ज़रूरी सुविधा।',
    features: [
      {
        id: 'voice_billing',
        title: 'AI वॉइस बिलिंग',
        description: 'कुछ ही सेकंड में बिल बनाने के लिए गुजराती, हिंदी, अंग्रेज़ी या मिक्स भाषा में बोलें।',
      },
      {
        id: 'gst_bill',
        title: '5% GST के साथ ऑटो बिल',
        description: 'टैक्सेबल वैल्यू, CGST 2.5%, SGST 2.5% और राउंड-ऑफ अपने-आप कैलकुलेट होता है।',
      },
      {
        id: 'udhar_book',
        title: 'डिजिटल उधार बही (बही खाता)',
        description: 'हर ग्राहक का बकाया उधार और भुगतान इतिहास एक साफ़ बही खाते में सुरक्षित रहता है।',
      },
      {
        id: 'udhar_chitthi',
        title: 'उधार चिट्ठी और रिमाइंडर लेटर',
        description: 'बही खाता स्टाइल उधार चिट्ठी और EN, HI या GU में विनम्र रिमाइंडर लेटर बनाएं।',
      },
      {
        id: 'pdf_print',
        title: 'PDF डाउनलोड और प्रिंट',
        description: 'ग्राहकों के लिए A4 या 80mm थर्मल रसीद डाउनलोड करें और साफ़ प्रिंट निकालें।',
      },
      {
        id: 'voice_announce',
        title: 'वॉइस अनाउंसमेंट',
        description: 'बिल सेव होने या भुगतान मिलने पर साउंडबॉक्स की तरह चाइम और बोलकर पुष्टि।',
      },
      {
        id: 'dashboard',
        title: 'डैशबोर्ड और आज का सारांश',
        description: 'आज की बिक्री, नकद/UPI/उधार का ब्यौरा, GST कुल और हाल के लेनदेन देखें।',
      },
      {
        id: 'products',
        title: 'सामान और स्टॉक प्रबंधन',
        description: 'अपनी दुकान के सामान, दाम, यूनिट और उपलब्ध स्टॉक को आसानी से संभालें।',
      },
      {
        id: 'multilingual',
        title: 'बहुभाषी (EN / HI / GU)',
        description: 'अंग्रेज़ी, हिंदी और गुजराती में इंटरफ़ेस और वॉइस अनाउंसमेंट आसानी से बदलें।',
      },
    ],

    howTitle: 'यह कैसे काम करता है',
    howSubtitle: 'बोलने से लेकर खाता अपडेट होने तक 5 आसान चरण।',
    steps: [
      {
        id: 'speak',
        title: 'दुकानदार बोलता है',
        description: 'माइक दबाकर ग्राहक का नाम, सामान या भुगतान अपनी भाषा में बोलें।',
      },
      {
        id: 'understand',
        title: 'AI समझता है',
        description: 'सामान, मात्रा, ग्राहक का नाम और भुगतान के शब्दों को सही पहचानता है।',
      },
      {
        id: 'approve',
        title: 'बिल जांच के लिए दिखता है',
        description: 'सेव करने से पहले मात्रा, दाम और कुल राशि आसानी से जांच लें।',
      },
      {
        id: 'payment',
        title: 'भुगतान का तरीका चुनें',
        description: 'नकद, UPI या उधार (वैकल्पिक भुगतान तारीख सहित) चुनें।',
      },
      {
        id: 'ledger',
        title: 'बही खाता और रिकॉर्ड अपने-आप अपडेट',
        description: 'स्टॉक, ग्राहक का उधार बैलेंस, आज का सारांश और रसीद तुरंत अपडेट रहते हैं।',
      },
    ],

    whoTitle: 'यह किसके लिए है',
    whoSubtitle: 'भारत के हर छोटे और स्थानीय व्यापार के लिए उपयोगी।',
    audiences: [
      {
        id: 'kirana',
        title: 'किराना स्टोर',
        description: 'रोज़मर्रा के राशन, अनाज, तेल और नियमित ग्राहकों के लिए तेज़ बिलिंग।',
      },
      {
        id: 'general',
        title: 'जनरल स्टोर',
        description: 'पैक सामान, रोज़ के ऑर्डर और बार-बार उधार लेने वाले ग्राहकों का सरल हिसाब।',
      },
      {
        id: 'retail',
        title: 'छोटे रिटेलर',
        description: 'जटिल सॉफ्टवेयर के बिना साफ़ डिजिटल बिल, GST सारांश और प्रिंट करने योग्य रसीद।',
      },
      {
        id: 'non_typing',
        title: 'टाइप करने में असहज दुकानदार',
        description: 'छोटे कीबोर्ड पर टाइप करने के बजाय अपनी भाषा में बोलकर बिल बनाएं।',
      },
    ],

    techTitle: 'तकनीक',
    techSubtitle: 'आधुनिक और भरोसेमंद वेब व वॉइस तकनीक से निर्मित।',

    teamTitle: 'हमारी टीम',
    teamSubtitle: 'नाम, भूमिका और विवरण आसानी से src/config/aboutConfig.ts में बदल सकते हैं।',

    visionTitle: 'हमारा विज़न',
    visionQuote: 'भारत की हर स्थानीय दुकान तक सरल, वॉइस-पावर्ड डिजिटल हिसाब-किताब पहुँचाना।',

    contactTitle: 'संपर्क और सुझाव',
    contactSubtitle: 'कोई सुझाव या सवाल है? नीचे संपर्क कार्ड पर क्लिक करें या अपना संदेश लिखें।',
    contactEmailLabel: 'ईमेल',
    contactPhoneLabel: 'फ़ोन',
    contactLocationLabel: 'स्थान',
    sendFeedbackButton: 'सुझाव भेजें',
    feedbackNameLabel: 'आपका नाम या ईमेल (वैकल्पिक)',
    feedbackNamePlaceholder: 'जैसे रमेश पटेल / ramesh@example.com',
    feedbackMessageLabel: 'सुझाव संदेश *',
    feedbackMessagePlaceholder: 'अपना सुझाव, समस्या या प्रश्न लिखें...',
    feedbackEmptyError: 'कृपया पहले अपना सुझाव संदेश लिखें।',
    feedbackReadyTitle: 'सुझाव भेजने के लिए तैयार है',
    feedbackReadyNote: 'अगर आपका ईमेल ऐप अपने-आप नहीं खुला, तो नीचे क्लिक करें या संदेश कॉपी करके भेजें।',
    openEmailAppButton: 'ईमेल ऐप खोलें',
    copyMessageButton: 'संदेश कॉपी करें',
    copiedLabel: 'कॉपी हो गया',
    copyLabel: 'कॉपी',
    openMapLabel: 'मैप्स में खोलें',

    footerLine: 'भारत के दुकानदारों के लिए प्यार से बनाया गया - Powered by Crystal Counter',
  },
  gu: {
    navBackToLogin: 'લોગ ઇન પર પાછા જાઓ',
    heroTitle: 'Crystal Counter',
    heroTagline: 'બસ બોલો, અને તમારી દુકાનનો હિસાબ આપમેળે સંભાળાશે!',
    heroGreeting: 'નમસ્તે! તમારા ડિજિટલ મુનીમજીમાં આપનું સ્વાગત છે',
    heroDescription:
      'ભારતની રોજિંદી દુકાનો માટે બનાવેલું સરળ, વોઇસ-પાવર્ડ બિલિંગ અને ડિજિટલ બહી ખાતું.',
    ctaStartBilling: 'બિલિંગ શરૂ કરો',
    ctaSeeFeatures: 'ફીચર્સ જુઓ',

    problemTitle: 'સમસ્યા',
    problemBody:
      'ભીડના સમયે નાના દુકાનદારોનો બિલ ટાઈપ કરવામાં સમય બગડે છે અને ઉધાર કાગળની નોટબુકમાં લખાય છે, જ્યાં હિસાબ ખોવાઈ જાય છે, ભુલાઈ જાય છે અથવા વિવાદ થાય છે.',
    solutionTitle: 'અમારું સમાધાન',
    solutionBody:
      'ગુજરાતી, હિન્દી અથવા અંગ્રેજીમાં બોલો, અને AI આપમેળે બિલ બનાવે છે, ગ્રાહકનું ખાતું અપડેટ કરે છે અને ઉધારનો હિસાબ રાખે છે.',

    featuresTitle: 'મુખ્ય ફીચર્સ',
    featuresSubtitle: 'દુકાનના રોજિંદા બિલિંગ અને ઉધાર ખાતા માટે જરૂરી દરેક સુવિધા.',
    features: [
      {
        id: 'voice_billing',
        title: 'AI વોઇસ બિલિંગ',
        description: 'થોડી જ સેકન્ડમાં બિલ બનાવવા ગુજરાતી, હિન્દી, અંગ્રેજી કે મિક્સ ભાષામાં બોલો.',
      },
      {
        id: 'gst_bill',
        title: '5% GST સાથે ઓટો બિલ',
        description: 'કરપાત્ર રકમ, CGST 2.5%, SGST 2.5% અને રાઉન્ડ-ઓફ આપમેળે ગણાય છે.',
      },
      {
        id: 'udhar_book',
        title: 'ડિજિટલ ઉધાર ખાતું (બહી ખાતું)',
        description: 'દરેક ગ્રાહકની બાકી રકમ અને ચુકવણી ઇતિહાસ એક વ્યવસ્થિત ખાતામાં રહે છે.',
      },
      {
        id: 'udhar_chitthi',
        title: 'ઉધાર ચિઠ્ઠી અને રિમાઇન્ડર લેટર',
        description: 'બહી ખાતા સ્ટાઇલ ઉધાર ચિઠ્ઠી અને EN, HI કે GU માં નમ્ર રિમાઇન્ડર લેટર બનાવો.',
      },
      {
        id: 'pdf_print',
        title: 'PDF ડાઉનલોડ અને પ્રિન્ટ',
        description: 'ગ્રાહકો માટે A4 અથવા 80mm થર્મલ રસીદ ડાઉનલોડ કરો અને પ્રિન્ટ કાઢો.',
      },
      {
        id: 'voice_announce',
        title: 'વોઇસ અનાઉન્સમેન્ટ',
        description: 'બિલ સેવ થાય કે ચુકવણી મળે ત્યારે સાઉન્ડબોક્સ જેવી ચાઇમ અને બોલીને ખાતરી.',
      },
      {
        id: 'dashboard',
        title: 'ડેશબોર્ડ અને આજનો સારાંશ',
        description: 'આજનું વેચાણ, રોકડા/UPI/ઉધાર વિભાજન, GST કુલ અને તાજેતરના વ્યવહારો જુઓ.',
      },
      {
        id: 'products',
        title: 'વસ્તુઓ અને સ્ટોક સંચાલન',
        description: 'દુકાનની વસ્તુઓ, ભાવ, યુનિટ અને ઉપલબ્ધ સ્ટોક સરળતાથી સંભાળો.',
      },
      {
        id: 'multilingual',
        title: 'બહુભાષી (EN / HI / GU)',
        description: 'અંગ્રેજી, હિન્દી અને ગુજરાતીમાં ઇન્ટરફેસ અને વોઇસ અનાઉન્સમેન્ટ તરત બદલો.',
      },
    ],

    howTitle: 'આ કેવી રીતે કામ કરે છે',
    howSubtitle: 'બોલવાથી લઈને ખાતું અપડેટ થવા સુધીના 5 સરળ પગલાં.',
    steps: [
      {
        id: 'speak',
        title: 'દુકાનદાર બોલે છે',
        description: 'માઇક દબાવીને ગ્રાહકનું નામ, વસ્તુઓ અથવા ચુકવણી તમારી ભાષામાં બોલો.',
      },
      {
        id: 'understand',
        title: 'AI સમજે છે',
        description: 'વસ્તુઓ, જથ્થો, ગ્રાહકનું નામ અને ચુકવણીના શબ્દો સચોટ ઓળખે છે.',
      },
      {
        id: 'approve',
        title: 'બિલ ચકાસણી માટે દેખાય છે',
        description: 'સેવ કરતા પહેલા જથ્થો, ભાવ અને કુલ રકમ આરામથી તપાસી લો.',
      },
      {
        id: 'payment',
        title: 'ચુકવણી પસંદ કરો',
        description: 'રોકડા, UPI અથવા ઉધાર (વૈકલ્પિક ચુકવણી તારીખ સાથે) પસંદ કરો.',
      },
      {
        id: 'ledger',
        title: 'ખાતું અને રેકોર્ડ આપમેળે અપડેટ',
        description: 'સ્ટોક, ગ્રાહકનું ઉધાર બેલેન્સ, આજનો સારાંશ અને રસીદ તરત અપડેટ થાય છે.',
      },
    ],

    whoTitle: 'આ કોના માટે છે',
    whoSubtitle: 'ભારતના દરેક નાના અને સ્થાનિક વેપારીઓ માટે બનાવેલું.',
    audiences: [
      {
        id: 'kirana',
        title: 'કિરાણા સ્ટોર',
        description: 'રોજિંદા અનાજ, તેલ, મસાલા અને નિયમિત ગ્રાહકો માટે ઝડપી બિલિંગ.',
      },
      {
        id: 'general',
        title: 'જનરલ સ્ટોર',
        description: 'પેકેજ્ડ વસ્તુઓ અને વારંવાર ઉધાર લેતા ગ્રાહકોનો સરળ હિસાબ.',
      },
      {
        id: 'retail',
        title: 'નાના રિટેલર્સ',
        description: 'જટિલ સોફ્ટવેર વગર સાફ ડિજિટલ બિલ, GST સારાંશ અને પ્રિન્ટેબલ રસીદ.',
      },
      {
        id: 'non_typing',
        title: 'ટાઇપ કરવામાં અસુવિધા ધરાવતા દુકાનદારો',
        description: 'નાના કીબોર્ડ પર ટાઇપ કરવાને બદલે તમારી ભાષામાં બોલીને બિલ બનાવો.',
      },
    ],

    techTitle: 'ટેકનોલોજી',
    techSubtitle: 'આધુનિક અને વિશ્વસનીય વેબ અને વોઇસ ટેકનોલોજી પર આધારિત.',

    teamTitle: 'અમારી ટીમ',
    teamSubtitle: 'નામ, ભૂમિકા અને વિગત src/config/aboutConfig.ts માં સરળતાથી બદલી શકાય છે.',

    visionTitle: 'અમારું વિઝન',
    visionQuote: 'ભારતની દરેક સ્થાનિક દુકાન સુધી સરળ, વોઇસ-પાવર્ડ ડિજિટલ હિસાબ-કિતાબ પહોંચાડવો.',

    contactTitle: 'સંપર્ક અને સૂચનો',
    contactSubtitle: 'કોઈ સૂચન કે પ્રશ્ન છે? નીચે સંપર્ક કાર્ડ પર ક્લિક કરો અથવા તમારો સંદેશ લખો.',
    contactEmailLabel: 'ઈમેઈલ',
    contactPhoneLabel: 'ફોન',
    contactLocationLabel: 'સ્થળ',
    sendFeedbackButton: 'સૂચન મોકલો',
    feedbackNameLabel: 'તમારું નામ અથવા ઈમેઈલ (વૈકલ્પિક)',
    feedbackNamePlaceholder: 'દા.ત. રમેશ પટેલ / ramesh@example.com',
    feedbackMessageLabel: 'સૂચન સંદેશ *',
    feedbackMessagePlaceholder: 'તમારું સૂચન, સમસ્યા અથવા પ્રશ્ન લખો...',
    feedbackEmptyError: 'કૃપા કરીને પહેલા તમારો સંદેશ લખો.',
    feedbackReadyTitle: 'સૂચન મોકલવા માટે તૈયાર છે',
    feedbackReadyNote: 'જો તમારી ઈમેઈલ એપ આપમેળે ન ખૂલી હોય, તો નીચે ક્લિક કરો અથવા સંદેશ કોપી કરીને મોકલો.',
    openEmailAppButton: 'ઈમેઈલ એપ ખોલો',
    copyMessageButton: 'સંદેશ કોપી કરો',
    copiedLabel: 'કોપી થયું',
    copyLabel: 'કોપી',
    openMapLabel: 'મેપ્સમાં ખોલો',

    footerLine: 'ભારતના દુકાનદારો માટે પ્રેમથી બનાવેલું - Powered by Crystal Counter',
  },
};
