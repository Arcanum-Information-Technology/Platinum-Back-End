export const DEFAULT_BRANDS = [
  {
    slug: "shakespeare",
    name: "Shakespeare",
    category: "Café • Restaurant & Patisserie",
    filterGroups: ["Cafés", "Casual Dining"],
    location: "Bawabat Al Sharq Mall • UAE",
    photo: "/images/brand-shakespeare.jpg",
    logo: "/images/brand-shakespeare-logo.jpg",
    href: "https://shakespeare.ae/",
    shortDescription:
      "Victorian-inspired elegance serving artisanal patisserie, gourmet all-day dining, and signature hospitality.",
    description:
      "Shakespeare blends timeless Victorian charm with contemporary culinary craftsmanship across the UAE.",
  },
  {
    slug: "otantik",
    name: "Otantik Café & Restaurant",
    category: "Middle Eastern Grills & Shisha Lounge",
    filterGroups: ["Fine Dining", "International Cuisine"],
    location: "Prime Waterfront Promenade • UAE",
    photo: "/images/brand-otantik.jpg",
    logo: "/images/brand-otantik-logo.jpg",
    href: "https://otantik.ae/",
    shortDescription:
      "Authentic Levantine and Mediterranean culinary heritage presented in an upscale, warm setting.",
    description:
      "Otantik celebrates rich Mediterranean and Levantine flavors crafted from traditional recipes with modern elegance.",
  },
  {
    slug: "chinese-connection",
    name: "Chinese Connection",
    category: "Contemporary Pan-Asian & Dim Sum",
    filterGroups: ["Casual Dining", "International Cuisine"],
    location: "Metropolitan Mall • UAE",
    photo: "/images/brand-chinese.jpg",
    logo: "/images/brand-chinese-logo.jpg",
    href: "https://chineseconnection.ae/",
    shortDescription:
      "Vibrant wok-fired classics and contemporary Asian flavors crafted for modern urban dining.",
    description:
      "Chinese Connection delivers bold, authentic Asian dishes with consistent quality and welcoming hospitality.",
  },
  {
    slug: "gibran",
    name: "Gibran & Co",
    category: "Artisanal Lebanese",
    filterGroups: ["Fine Dining", "International Cuisine"],
    location: "Coastal Dining District • UAE",
    photo: "/images/brand-gibran.jpg",
    logo: "/images/brand-gibran-logo.jpg",
    href: "https://gibranandco.ae/",
    shortDescription:
      "A contemporary culinary house rooted in Lebanese traditions, fresh coastal ingredients, and refined table craft.",
    description:
      "A contemporary culinary house rooted in Lebanese traditions, fresh coastal ingredients, and refined table craft.",
  },
  {
    slug: "istanbul-tantouni",
    name: "Istanbul Tantouni",
    category: "Authentic Turkish",
    filterGroups: ["Casual Dining", "International Cuisine"],
    location: "Abu Dhabi • UAE",
    photo: "/images/brand-istanbul-food.jpg",
    logo: "/images/brand-istanbul-v2.jpg",
    href: "https://www.instagram.com/istanbul_tantouni?hvrq=Mmg4aTFhY29qM3Fr&utm_source=qr",
    shortDescription:
      "Rich Turkish culinary heritage — freshly seared tantouni wraps bursting with authentic spiced flavor.",
    description:
      "Experience the rich heritage of Turkish cooking — freshly seared tantouni wraps bursting with spiced flavor.",
  },
  {
    slug: "shawarma-king",
    name: "Shawarma King",
    category: "Gourmet Street Craft",
    filterGroups: ["Casual Dining"],
    location: "Abu Dhabi • UAE",
    photo: "/images/brand-shawarma-food.jpg",
    logo: "/images/brand-shawarma.jpg",
    href: "https://www.instagram.com/shawarma_king_uae?lqvp=MWYwNXNuM2gxOWgyMg%3D%3D&utm_source=qr",
    shortDescription:
      "Fresh, authentic shawarma crafted with marinated meats, house-made garlic sauces, and consistent quality.",
    description:
      "Preparing fresh, authentic shawarma crafted with marinated meats, house-made garlic sauces, and consistent quality.",
  },
  {
    slug: "bogo",
    name: "BOGO",
    category: "Signature Smash Burgers",
    filterGroups: ["Casual Dining"],
    location: "Abu Dhabi • UAE",
    photo: "/images/brand-bogo-food.jpg",
    logo: "/images/brand-bogo.jpg",
    href: "https://www.instagram.com/bogo_uae?knvt=MWc4dzFqbmEwNG45Mw%3D%3D&utm_source=qr",
    shortDescription:
      "Abu Dhabi-born comfort favorites — fresh, generous smash burgers paired with unbeatable buy-one-get-one value.",
    description:
      "An Abu Dhabi-born brand bringing everyday comfort favorites to the table — fresh, generous smash burgers paired with unbeatable buy-one-get-one value.",
  },
];

export const DEFAULT_CMS_PAGES = [
  { title: "Home", slug: "/", template: "Home", sectionsCount: 10, status: "published", isSystem: true },
  { title: "About Us", slug: "/about-us", template: "About", sectionsCount: 8, status: "published", isSystem: true },
  { title: "Brands", slug: "/brands", template: "Brands", sectionsCount: 4, status: "published", isSystem: true },
  { title: "Catering", slug: "/catering", template: "Catering", sectionsCount: 3, status: "published", isSystem: true },
  { title: "Franchise", slug: "/franchise", template: "Franchise", sectionsCount: 3, status: "published", isSystem: true },
  { title: "Contact Us", slug: "/contact-us", template: "Contact", sectionsCount: 3, status: "published", isSystem: true },
  { title: "Shakespeare", slug: "/brands/shakespeare", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  { title: "Otantik Café & Restaurant", slug: "/brands/otantik", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  { title: "Chinese Connection", slug: "/brands/chinese-connection", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  { title: "Gibran & Co", slug: "/brands/gibran", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  { title: "Istanbul Tantouni", slug: "/brands/istanbul-tantouni", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  { title: "Shawarma King", slug: "/brands/shawarma-king", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  { title: "BOGO", slug: "/brands/bogo", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
];

export const DEFAULT_TESTIMONIALS = [
  {
    name: "Sophie Laurent",
    role: "Culinary Director & Guest",
    badge: "VERIFIED GUEST",
    location: "Dubai, UAE",
    quote:
      "Every detail — from the artisanal pastries at Shakespeare to the warm, attentive service — reflects true hospitality craftsmanship.",
    rating: 5,
    avatar: "/images/default-avatar.jpg",
  },
  {
    name: "Eveline Gagneux",
    role: "Hospitality Consultant",
    badge: "VERIFIED PARTNER",
    location: "Abu Dhabi, UAE",
    quote:
      "Platinum Hospitality Management brings remarkable operational discipline and brand consistency across every concept in their portfolio.",
    rating: 5,
    avatar: "/images/default-avatar.jpg",
  },
  {
    name: "Ahmed Al Mansoori",
    role: "Customer & Investment Partner",
    badge: "VERIFIED PARTNER",
    location: "United Arab Emirates",
    quote:
      "A highly professional team with deep industry knowledge. Platinum Hospitality Management delivers efficient systems, reliable execution, and sustainable growth across hospitality operations.",
    rating: 5,
    avatar: "/images/default-avatar.jpg",
  },
];

export const DEFAULT_FAQS = [
  {
    question: "Do you accommodate dietary preferences and restrictions?",
    answer:
      "Please share any dietary requirements or preferences in your enquiry so our culinary team can plan suitable options for your guests.",
    category: "CATERING",
    sortOrder: 1,
  },
  {
    question: "How does the catering quotation process work?",
    answer:
      "Once you submit your event details—date, location, estimated guest count, and event type—our team reviews your requirements and prepares a tailored quotation.",
    category: "CATERING",
    sortOrder: 2,
  },
  {
    question: "Are service staff and setup arrangements included?",
    answer:
      "Yes, we coordinate presentation, setup, and hospitality service options based on your venue and event style. Specific logistics are confirmed during consultation.",
    category: "CATERING",
    sortOrder: 3,
  },
  {
    question: "Which UAE locations and guest capacities do you serve?",
    answer:
      "Include your emirate, venue, and estimated guest count in the enquiry form below so our team can confirm availability and operational arrangements for your location.",
    category: "CATERING",
    sortOrder: 4,
  },
  {
    question: "How far in advance should we book catering?",
    answer:
      "We recommend reaching out as soon as your event date and guest estimate are clear so our team has ample time to coordinate menus and logistics.",
    category: "CATERING",
    sortOrder: 5,
  },
];

export const DEFAULT_CATERING_FAQS = [
  {
    question: "Can menus be customized for our event?",
    answer:
      "Yes. Every catering proposal is tailored around your event format, guest profile, and culinary preferences, drawing from Platinum Hospitality Management's dining concepts.",
    category: "CATERING",
    sortOrder: 1,
  },
  {
    question: "Do you accommodate dietary preferences and restrictions?",
    answer:
      "Please share any dietary requirements or preferences in your enquiry so our culinary team can plan suitable options for your guests.",
    category: "CATERING",
    sortOrder: 2,
  },
  {
    question: "How does the catering quotation process work?",
    answer:
      "Once you submit your event details—date, location, estimated guest count, and event type—our team reviews your requirements and prepares a tailored quotation.",
    category: "CATERING",
    sortOrder: 3,
  },
  {
    question: "Are service staff and setup arrangements included?",
    answer:
      "Yes, we coordinate presentation, setup, and hospitality service options based on your venue and event style. Specific logistics are confirmed during consultation.",
    category: "CATERING",
    sortOrder: 4,
  },
  {
    question: "Which UAE locations and guest capacities do you serve?",
    answer:
      "Include your emirate, venue, and estimated guest count in the enquiry form below so our team can confirm availability and operational arrangements for your location.",
    category: "CATERING",
    sortOrder: 5,
  },
  {
    question: "How far in advance should we book catering?",
    answer:
      "We recommend reaching out as soon as your event date and guest estimate are clear so our team has ample time to coordinate menus and logistics.",
    category: "CATERING",
    sortOrder: 6,
  },
];
