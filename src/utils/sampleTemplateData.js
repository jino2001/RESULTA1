export const sampleInvoiceData = {
  company: {
    name: "შპს რეზულტა",
    code: "405123456",
    address: "თბილისი, ჭავჭავაძის გამზ. 37",
    email: "info@rezulta.ge",
    phone: "+995 555 12 34 56",
    director: "გიორგი მაისურაძე",
    logo: "",
  },
  client: {
    name: "შპს ალფა ჯგუფი",
    code: "404987654",
    address: "თბილისი, პეკინის გამზ. 15",
    email: "finance@alpha.ge",
    phone: "+995 322 11 22 33",
  },
  document: {
    number: "INV-2026-001",
    date: "2026-05-01",
    dueDate: "2026-05-10",
    total: "1,770.00 ₾",
    notes: "გთხოვთ, გადახდა განახორციელოთ მითითებულ ვადაში.",
  },
  invoice: {
    number: "INV-2026-001",
    date: "2026-05-01",
    total: "1,770.00 ₾",
  },
  items: [
    {
      description: "საკონსულტაციო მომსახურება",
      quantity: 1,
      unitPrice: 1200,
      total: 1200,
    },
    {
      description: "დოკუმენტაციის მომზადება",
      quantity: 3,
      unitPrice: 190,
      total: 570,
    },
  ],
  notes: "საგადასახადო დოკუმენტი მომზადებულია Resulta-ში.",
};

export const sampleActData = {
  placeholderFallback: "—",
  act_number: "ACT-2026-004",
  act_date: "2026-05-01",
  city: "თბილისი",
  provider_name: "შპს რეზულტა",
  provider_id: "405123456",
  provider_address: "თბილისი, ჭავჭავაძის გამზ. 37",
  provider_representative: "დირექტორი გიორგი მაისურაძე",
  provider_phone: "+995 555 12 34 56",
  provider_email: "info@rezulta.ge",
  receiver_name: "შპს ბეტა სოლუშენს",
  receiver_id: "406555111",
  receiver_address: "ქუთაისი, რუსთაველის ქ. 8",
  receiver_representative: "დირექტორი ნინო ლომიძე",
  receiver_phone: "+995 431 24 25 26",
  receiver_email: "office@beta.ge",
  total_amount: "950.00",
  total_amount_words: "ცხრაას ორმოცდაათი ლარი",
  company: {
    name: "შპს რეზულტა",
    code: "405123456",
    address: "თბილისი, ჭავჭავაძის გამზ. 37",
    email: "info@rezulta.ge",
    phone: "+995 555 12 34 56",
    logo: "",
  },
  client: {
    name: "შპს ბეტა სოლუშენს",
    code: "406555111",
    address: "ქუთაისი, რუსთაველის ქ. 8",
    email: "office@beta.ge",
    phone: "+995 431 24 25 26",
    director: "ნინო ლომიძე",
  },
  document: {
    number: "ACT-2026-004",
    date: "2026-05-01",
    dueDate: "",
    total: "950.00 ₾",
    notes: "მხარეები ადასტურებენ მომსახურების სრულად შესრულებას.",
    balanceDate: "2026-04-30",
    balanceDateText: "2026 წლის 30/04",
    periodStart: "2026-04-01",
    periodEnd: "2026-04-30",
    openingBalance: "0.00 ₾",
    debitTurnover: "950.00 ₾",
    creditTurnover: "0.00 ₾",
    closingBalance: "950.00 ₾",
    closingBalanceWords: "ცხრაას ორმოცდაათი",
  },
  invoice: {
    number: "",
    date: "",
    total: "950.00 ₾",
  },
  items: [
    {
      name: "სისტემის კონფიგურაცია",
      description: "სისტემის კონფიგურაცია",
      quantity: 1,
      unit: "მომსახურება",
      unitPrice: 650,
      totalPrice: 650,
      total: 650,
    },
    {
      name: "ტრენინგი თანამშრომლებისთვის",
      description: "ტრენინგი თანამშრომლებისთვის",
      quantity: 2,
      unit: "საათი",
      unitPrice: 150,
      totalPrice: 300,
      total: 300,
    },
  ],
  notes: "აქტი შედგენილია ორ ეგზემპლარად, თითო თითოეული მხარისთვის.",
};

export const sampleContractData = {
  company: {
    name: "შპს რეზულტა",
    code: "405123456",
    address: "თბილისი, ჭავჭავაძის გამზ. 37",
    email: "info@rezulta.ge",
    phone: "+995 555 12 34 56",
    logo: "",
  },
  client: {
    name: "შპს გამა კომერსი",
    code: "402222333",
    address: "ბათუმი, მემედ აბაშიძის ქ. 21",
    email: "legal@gamma.ge",
    phone: "+995 422 20 30 40",
  },
  document: {
    number: "CON-2026-002",
    date: "2026-05-01",
    dueDate: "2026-12-31",
    total: "5,000.00 ₾",
    totalWithPeriod: "5,000.00 ₾ თვიურად",
    pricePeriod: "monthly",
    pricePeriodLabel: "თვიურად",
    notes: "ხელშეკრულება ძალაშია ხელმოწერის დღიდან.",
  },
  invoice: {
    number: "",
    date: "",
    total: "5,000.00 ₾",
    totalWithPeriod: "5,000.00 ₾ თვიურად",
    pricePeriod: "monthly",
    pricePeriodLabel: "თვიურად",
  },
  pricePeriod: "monthly",
  pricePeriodLabel: "თვიურად",
  priceWithPeriod: "5,000.00 ₾ თვიურად",
  items: [
    {
      description: "თვიური მომსახურების პაკეტი",
      quantity: 5,
      unitPrice: 1000,
      total: 5000,
      pricePeriod: "monthly",
      pricePeriodLabel: "თვიურად",
    },
  ],
  notes: "მხარეები შეთანხმდნენ მომსახურების პირობებზე წინამდებარე ხელშეკრულებით.",
  clauses: [
    {
      title: "ხელშეკრულების საგანი",
      clauses: [
        {
          text: "მხარეები თანხმდებიან წინამდებარე ხელშეკრულებით განსაზღვრულ ძირითად პირობებზე.",
          order: 1,
        },
      ],
      order: 1,
    },
    {
      title: "მხარეთა უფლება-მოვალეობები",
      clauses: [
        {
          text: "მხარეები ვალდებულნი არიან შეასრულონ ხელშეკრულებით ნაკისრი ვალდებულებები.",
          order: 1,
        },
      ],
      order: 2,
    },
  ],
};

export const getSampleData = (documentType) => {
  if (documentType === "act" || documentType === "acceptance_act" || documentType === "reconciliation_act") {
    return sampleActData;
  }
  if (
    documentType === "contract" ||
    documentType === "lease_contract" ||
    documentType === "rental_contract" ||
    documentType === "rental_car_contract"
  ) {
    return sampleContractData;
  }
  return sampleInvoiceData;
};
