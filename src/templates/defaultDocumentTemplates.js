const baseCss = `
  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    color: #1f2937;
    background: #ffffff;
    font-family: Arial, sans-serif;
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
  name: "სტანდარტული მიღება-ჩაბარების აქტი",
  documentType: "act",
  isDefault: true,
  html: `
    <main class="page">
      <header class="header">
        <div>
          <h1 class="title">მიღება-ჩაბარების აქტი</h1>
          <div class="muted">აქტი N {{document.number}}</div>
        </div>
        <div class="meta">
          <div><strong>თარიღი:</strong> {{document.date}}</div>
          <div><strong>ღირებულება:</strong> {{document.total}}</div>
        </div>
      </header>

      <section class="section grid">
        <div class="box">
          <h3>შემსრულებელი</h3>
          <div class="line">{{company.name}}</div>
          <div class="line">ს/კ: {{company.code}}</div>
          <div class="line">{{company.address}}</div>
          <div class="line">{{company.email}} · {{company.phone}}</div>
        </div>
        <div class="box">
          <h3>დამკვეთი</h3>
          <div class="line">{{client.name}}</div>
          <div class="line">ს/კ: {{client.code}}</div>
          <div class="line">{{client.address}}</div>
          <div class="line">{{client.email}} · {{client.phone}}</div>
        </div>
      </section>

      <section class="section">
        <p>
          მხარეები ადასტურებენ, რომ ქვემოთ ჩამოთვლილი სამუშაოები/მომსახურება შესრულებულია
          შეთანხმებული პირობების შესაბამისად.
        </p>
        {{items}}
        <div class="total">სულ: {{document.total}}</div>
      </section>

      <section class="notes">
        <strong>შენიშვნა:</strong> {{document.notes}}
      </section>

      <section class="signatures">
        <div class="signature-line">შემსრულებელი</div>
        <div class="signature-line">დამკვეთი</div>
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
        <div class="total">ღირებულება: {{document.total}}</div>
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
  if (documentType === "act") return defaultActTemplate;
  if (documentType === "contract") return defaultContractTemplate;
  return defaultInvoiceTemplate;
};
