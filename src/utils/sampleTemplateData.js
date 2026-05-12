export const sampleInvoiceData = {
  company: {
    name: "შპს რეზულტა",
    code: "405123456",
    address: "თბილისი, ჭავჭავაძის გამზ. 37",
    email: "info@rezulta.ge",
    phone: "+995 555 12 34 56",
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
  },
  document: {
    number: "ACT-2026-004",
    date: "2026-05-01",
    dueDate: "",
    total: "950.00 ₾",
    notes: "მხარეები ადასტურებენ მომსახურების სრულად შესრულებას.",
  },
  invoice: {
    number: "",
    date: "",
    total: "950.00 ₾",
  },
  items: [
    {
      description: "სისტემის კონფიგურაცია",
      quantity: 1,
      unitPrice: 650,
      total: 650,
    },
    {
      description: "ტრენინგი თანამშრომლებისთვის",
      quantity: 2,
      unitPrice: 150,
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
    notes: "ხელშეკრულება ძალაშია ხელმოწერის დღიდან.",
  },
  invoice: {
    number: "",
    date: "",
    total: "5,000.00 ₾",
  },
  items: [
    {
      description: "თვიური მომსახურების პაკეტი",
      quantity: 5,
      unitPrice: 1000,
      total: 5000,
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
