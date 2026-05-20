const baseCss = `
  @font-face {
    font-family: "Noto Sans Georgian";
    src: url("/fonts/NotoSansGeorgian-Regular.ttf") format("truetype");
    font-weight: 400;
    font-style: normal;
  }

  @font-face {
    font-family: "Noto Sans Georgian";
    src: url("/fonts/NotoSansGeorgian-Bold.ttf") format("truetype");
    font-weight: 700;
    font-style: normal;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    color: #1f2937;
    background: #ffffff;
    font-family: "Noto Sans Georgian", Arial, sans-serif;
    font-size: 13px;
    line-height: 1.55;
  }

  .page {
    width: 210mm;
    min-height: 297mm;
    padding: 18mm;
    margin: 0 auto;
    background: #ffffff;
  }

  .header {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    border-bottom: 2px solid #111827;
    padding-bottom: 18px;
    margin-bottom: 28px;
  }

  .title {
    margin: 0 0 8px;
    color: #111827;
    font-size: 24px;
    font-weight: 700;
  }

  .muted {
    color: #6b7280;
  }

  .meta {
    min-width: 190px;
    text-align: right;
  }

  .section {
    margin-bottom: 24px;
  }

  .section h2 {
    margin: 0 0 10px;
    color: #111827;
    font-size: 16px;
    font-weight: 700;
  }

  .legal-text {
    margin: 0 0 12px;
    text-align: justify;
  }

  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 22px;
  }

  .box {
    border: 1px solid #d1d5db;
    padding: 14px;
  }

  .box h3 {
    margin: 0 0 10px;
    font-size: 14px;
    color: #111827;
  }

  .line {
    margin: 3px 0;
  }

  .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
  }

  .items-table th,
  .items-table td {
    border: 1px solid #d1d5db;
    padding: 9px;
    text-align: left;
    vertical-align: top;
  }

  .items-table th {
    background: #f3f4f6;
    color: #111827;
    font-weight: 700;
  }

  .total {
    margin-top: 18px;
    text-align: right;
    font-size: 18px;
    font-weight: 700;
  }

  .amount-summary {
    margin-top: 16px;
    padding: 12px 14px;
    border: 1px solid #d1d5db;
    background: #f9fafb;
  }

  .amount-summary .line {
    margin: 2px 0;
  }

  .notes {
    border-top: 1px solid #e5e7eb;
    padding-top: 14px;
    white-space: pre-wrap;
  }

  .contract-clauses {
    margin: 24px 0;
  }

  .contract-clause {
    margin-bottom: 18px;
  }

  .contract-clause h3 {
    margin: 0 0 10px;
    font-size: 15px;
    color: #111827;
  }

  .contract-subclause {
    display: flex;
    gap: 10px;
    margin: 6px 0;
  }

  .contract-subclause strong {
    min-width: 34px;
  }

  .signatures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 32px;
    margin-top: 54px;
  }

  .signature-line {
    border-top: 1px solid #111827;
    padding-top: 8px;
    text-align: center;
  }

  .party-details {
    align-items: start;
    margin-top: 12px;
  }

  .signature-space {
    margin-top: 28px;
  }

  .acceptance-act {
    padding: 16mm 18mm 18mm;
    color: #0f172a;
  }

  .acceptance-act .header {
    align-items: stretch;
    border: 1px solid #e2e8f0;
    border-left: 4px solid #9333ea;
    border-radius: 8px;
    padding: 14px 16px;
    margin-bottom: 22px;
    background: #f8fafc;
  }

  .acceptance-act .title {
    margin-bottom: 6px;
    color: #0f172a;
    font-size: 21px;
    line-height: 1.25;
  }

  .acceptance-act .muted {
    color: #64748b;
    font-weight: 700;
  }

  .acceptance-act .meta {
    min-width: 150px;
    padding: 9px 11px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
  }

  .acceptance-act .section {
    margin-bottom: 20px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .acceptance-act .section h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 11px;
    padding-bottom: 7px;
    border-bottom: 1px solid #e2e8f0;
    color: #111827;
    font-size: 14px;
  }

  .acceptance-act .section h2::before {
    content: "";
    width: 6px;
    height: 18px;
    border-radius: 8px;
    background: #9333ea;
    flex: 0 0 auto;
  }

  .acceptance-act .legal-text {
    color: #334155;
    line-height: 1.7;
  }

  .acceptance-act strong {
    color: #0f172a;
  }

  .acceptance-act .items-table {
    border: 1px solid #dbe3ef;
    border-collapse: separate;
    border-spacing: 0;
    border-radius: 8px;
    overflow: hidden;
    font-size: 12px;
  }

  .acceptance-act .items-table th,
  .acceptance-act .items-table td {
    border: 0;
    border-top: 1px solid #e2e8f0;
    border-left: 1px solid #e2e8f0;
    padding: 8px 9px;
  }

  .acceptance-act .items-table th {
    border-top: 0;
    background: #f1f5f9;
    color: #334155;
    font-size: 11px;
  }

  .acceptance-act .items-table th:first-child,
  .acceptance-act .items-table td:first-child {
    border-left: 0;
    width: 34px;
    text-align: center;
  }

  .acceptance-act .amount-summary {
    width: 62%;
    margin-left: auto;
    border-color: #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
    color: #334155;
  }

  .acceptance-act .party-details {
    gap: 16px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .acceptance-act .box {
    border-color: #e2e8f0;
    border-radius: 8px;
    background: #ffffff;
    padding: 12px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .acceptance-act .box h3 {
    margin: -12px -12px 10px;
    padding: 8px 12px;
    border-bottom: 1px solid #e2e8f0;
    border-radius: 8px 8px 0 0;
    background: #f8fafc;
    color: #0f172a;
    font-size: 13px;
  }

  .acceptance-act .line {
    color: #334155;
    margin: 2px 0;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .acceptance-act .signature-space {
    margin-top: 24px;
    color: #64748b;
    padding-top: 7px;
  }
`;

export const defaultInvoiceTemplate = {
  name: "სტანდარტული ინვოისი",
  documentType: "invoice",
  isDefault: true,
  html: `
    <main class="page">
      <header class="header">
        <div>
          <h1 class="title">ინვოისი</h1>
          <div class="muted">მომწოდებელი: {{company.name}}</div>
          <div class="line">ს/კ: {{company.code}}</div>
          <div class="line">{{company.address}}</div>
          <div class="line">{{company.email}} · {{company.phone}}</div>
        </div>
        <div class="meta">
          <div><strong>N:</strong> {{invoice.number}}</div>
          <div><strong>თარიღი:</strong> {{invoice.date}}</div>
          <div><strong>გადახდის ვადა:</strong> {{document.dueDate}}</div>
        </div>
      </header>

      <section class="section grid">
        <div class="box">
          <h3>კომპანია</h3>
          <div class="line">{{company.name}}</div>
          <div class="line">ს/კ: {{company.code}}</div>
          <div class="line">{{company.address}}</div>
        </div>
        <div class="box">
          <h3>კლიენტი</h3>
          <div class="line">{{client.name}}</div>
          <div class="line">ს/კ: {{client.code}}</div>
          <div class="line">{{client.address}}</div>
          <div class="line">{{client.email}} · {{client.phone}}</div>
        </div>
      </section>

      <section class="section">
        {{items}}
        <div class="total">სულ: {{invoice.total}}</div>
      </section>

      <section class="notes">
        <strong>შენიშვნა:</strong> {{document.notes}}
      </section>

      <section class="signatures">
        <div class="signature-line">მომწოდებელი</div>
        <div class="signature-line">კლიენტი</div>
      </section>
    </main>
  `,
  css: baseCss,
};

export const defaultActTemplate = {
  name: "მიღება-ჩაბარების აქტი",
  documentType: "act",
  isDefault: true,
  html: `
    <main class="page acceptance-act">
      <header class="header">
        <div>
          <h1 class="title">მიღება-ჩაბარების აქტი № {{act_number}}</h1>
          <div class="muted">ქ. {{city}}</div>
        </div>
        <div class="meta">
          <div><strong>თარიღი:</strong> {{act_date}}</div>
        </div>
      </header>

      <section class="section">
        <p class="legal-text">
          ერთი მხრივ, <strong>{{provider_name}}</strong>, საიდენტიფიკაციო/პირადი ნომერი:
          <strong>{{provider_id}}</strong>, მისამართი: <strong>{{provider_address}}</strong>,
          წარმოდგენილი <strong>{{provider_representative}}</strong>-ის სახით, შემდგომში —
          <strong>„ჩამბარებელი“</strong>,
        </p>
        <p class="legal-text">
          და მეორე მხრივ, <strong>{{receiver_name}}</strong>, საიდენტიფიკაციო/პირადი ნომერი:
          <strong>{{receiver_id}}</strong>, მისამართი: <strong>{{receiver_address}}</strong>,
          წარმოდგენილი <strong>{{receiver_representative}}</strong>-ის სახით, შემდგომში —
          <strong>„მიმღები“</strong>,
        </p>
        <p class="legal-text">
          ერთობლივად წოდებულნი როგორც <strong>„მხარეები“</strong>, ვადგენთ წინამდებარე
          მიღება-ჩაბარების აქტს მასზედ, რომ:
        </p>
      </section>

      <section class="section">
        <h2>1. აქტის საგანი</h2>
        <p class="legal-text">
          ჩამბარებელმა მიმღებს გადასცა, ხოლო მიმღებმა ჩაიბარა ქვემოთ მითითებული
          საქონელი/მომსახურება/სამუშაო:
        </p>
        {{items_table}}
        <div class="amount-summary">
          <div class="line">სულ ღირებულება: <strong>{{total_amount}} ლარი</strong></div>
          <div class="line">სიტყვიერად: <strong>{{total_amount_words}}</strong></div>
        </div>
      </section>

      <section class="section">
        <h2>2. ხარისხი და შესაბამისობა</h2>
        <p class="legal-text">
          მიმღები ადასტურებს, რომ მიღებული საქონელი/მომსახურება/სამუშაო შეესაბამება
          მხარეთა შორის შეთანხმებულ პირობებს.
        </p>
        <p class="legal-text">
          მიმღებს მიღების მომენტისთვის არ გააჩნია პრეტენზია საქონლის/მომსახურების/სამუშაოს
          რაოდენობასთან, ხარისხთან ან შესრულების ვადებთან დაკავშირებით.
        </p>
      </section>

      <section class="section">
        <h2>3. მხარეთა დადასტურება</h2>
        <p class="legal-text">
          წინამდებარე აქტის ხელმოწერით მხარეები ადასტურებენ, რომ ჩაბარება განხორციელდა
          სრულად და სათანადო წესით.
        </p>
        <p class="legal-text">
          აქტი შედგენილია ორ თანაბარი იურიდიული ძალის მქონე ეგზემპლარად, თითო თითოეული
          მხარისათვის.
        </p>
      </section>

      <section class="section" data-pdf-avoid-break="true">
        <h2>მხარეთა რეკვიზიტები და ხელმოწერები</h2>
        <div class="grid party-details">
          <div class="box">
            <h3>ჩამბარებელი</h3>
            <div class="line">დასახელება/სახელი: {{provider_name}}</div>
            <div class="line">ს/ნ ან პ/ნ: {{provider_id}}</div>
            <div class="line">მისამართი: {{provider_address}}</div>
            <div class="line">ტელეფონი: {{provider_phone}}</div>
            <div class="line">ელ. ფოსტა: {{provider_email}}</div>
            <div class="signature-line signature-space">ხელმოწერა</div>
          </div>
          <div class="box">
            <h3>მიმღები</h3>
            <div class="line">დასახელება/სახელი: {{receiver_name}}</div>
            <div class="line">ს/ნ ან პ/ნ: {{receiver_id}}</div>
            <div class="line">მისამართი: {{receiver_address}}</div>
            <div class="line">ტელეფონი: {{receiver_phone}}</div>
            <div class="line">ელ. ფოსტა: {{receiver_email}}</div>
            <div class="signature-line signature-space">ხელმოწერა</div>
          </div>
        </div>
      </section>
    </main>
  `,
  css: baseCss,
};

export const defaultReconciliationTemplate = {
  name: "სტანდარტული შედარების აქტი",
  documentType: "act",
  isDefault: true,
  html: `
    <main class="page">
      <header class="header">
        <div>
          <h1 class="title">შედარების აქტი</h1>
          <div class="muted">აქტი N {{document.number}}</div>
        </div>
        <div class="meta">
          <div><strong>თარიღი:</strong> {{document.date}}</div>
          <div><strong>მდგომარეობით:</strong> {{document.balanceDateText}}</div>
        </div>
      </header>

      <section class="section grid">
        <div class="box">
          <h3>მიმწოდებელი</h3>
          <div class="line">{{company.name}}</div>
          <div class="line">ს/კ: {{company.code}}</div>
          <div class="line">{{company.address}}</div>
          <div class="line">{{company.email}} · {{company.phone}}</div>
        </div>
        <div class="box">
          <h3>მყიდველი</h3>
          <div class="line">{{client.name}}</div>
          <div class="line">ს/კ: {{client.code}}</div>
          <div class="line">{{client.address}}</div>
          <div class="line">{{client.email}} · {{client.phone}}</div>
        </div>
      </section>

      <section class="section">
        <p class="legal-text">
          ერთი მხრივ, შპს „{{company.name}}“, ს.კ. {{company.code}}
          (დირექტორი: {{company.director}}; შემდგომში - „მიმწოდებელი“) და მეორე მხრივ,
          შპს „{{client.name}}“, ს.კ. {{client.code}}
          (დირექტორი: {{client.director}}; შემდგომში - „მყიდველი“),
          ვდებთ წინამდებარე შედარების აქტს შემდეგზე:
        </p>
        <div class="amount-summary">
          <div class="line">
            1. {{document.balanceDateText}} მდგომარეობით „მყიდველს“ „მიმწოდებლის“ მიმართ
            ერიცხება დავალიანება <strong>{{document.closingBalance}}</strong>
            ({{document.closingBalanceWords}}) ლარის ოდენობით.
          </div>
        </div>
      </section>

      <section class="section">
        {{items}}
      </section>

      <section class="notes">
        <strong>შენიშვნა:</strong> {{document.notes}}
      </section>

      <section class="signatures">
        <div class="signature-line">მიმწოდებელი</div>
        <div class="signature-line">მყიდველი</div>
      </section>
    </main>
  `,
  css: baseCss,
};

export const defaultContractTemplate = {
  name: "სტანდარტული ხელშეკრულება",
  documentType: "contract",
  isDefault: true,
  html: `
    <main class="page">
      <header class="header">
        <div>
          <h1 class="title">მომსახურების ხელშეკრულება</h1>
          <div class="muted">ხელშეკრულება N {{document.number}}</div>
        </div>
        <div class="meta">
          <div><strong>თარიღი:</strong> {{document.date}}</div>
          <div><strong>მოქმედებს:</strong> {{document.dueDate}}</div>
        </div>
      </header>

      <section class="section grid">
        <div class="box">
          <h3>მომწოდებელი</h3>
          <div class="line">{{company.name}}</div>
          <div class="line">ს/კ: {{company.code}}</div>
          <div class="line">{{company.address}}</div>
          <div class="line">{{company.email}} · {{company.phone}}</div>
        </div>
        <div class="box">
          <h3>კლიენტი</h3>
          <div class="line">{{client.name}}</div>
          <div class="line">ს/კ: {{client.code}}</div>
          <div class="line">{{client.address}}</div>
          <div class="line">{{client.email}} · {{client.phone}}</div>
        </div>
      </section>

      <section class="section">
        <h3>ხელშეკრულების საგანი</h3>
        <p>
          მომწოდებელი იღებს ვალდებულებას გაუწიოს კლიენტს შეთანხმებული მომსახურება,
          ხოლო კლიენტი იღებს ვალდებულებას გადაიხადოს მომსახურების ღირებულება.
        </p>
      </section>

      <section class="section">
        {{items}}
        <div class="total">ღირებულება: {{document.totalWithPeriod}}</div>
      </section>

      {{clauses}}

      <section class="signatures">
        <div class="signature-line">მომწოდებელი</div>
        <div class="signature-line">კლიენტი</div>
      </section>
    </main>
  `,
  css: baseCss,
};

export const getDefaultTemplate = (documentType) => {
  if (documentType === "act" || documentType === "acceptance_act") return defaultActTemplate;
  if (documentType === "reconciliation_act") return defaultReconciliationTemplate;
  if (documentType === "contract") return defaultContractTemplate;
  return defaultInvoiceTemplate;
};
