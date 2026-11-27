export type Language = 'en' | 'vi';

export interface Translations {
  nav: {
    planner: string;
    tradeoff: string;
    materials: string;
    collection: string;
    bom: string;
    printProposal: string;
    bomCountLabel: string;
  };
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    subtitle: string;
    ctaPlanner: string;
    ctaMaterials: string;
    metricGridLabel: string;
    metricGridValue: string;
    metricWalkwayLabel: string;
    metricWalkwayValue: string;
    metricVocLabel: string;
    metricVocValue: string;
    cardCaption: string;
    cardSub: string;
  };
  planner: {
    eyebrow: string;
    title: string;
    subtitle: string;
    presetsLabel: string;
    savedDesignsLabel: string;
    saveCurrent: string;
    savePlaceholder: string;
    exportSvg: string;
    roomDimensions: string;
    widthLabel: string;
    depthLabel: string;
    areaLabel: string;
    footprintLabel: string;
    circulationLabel: string;
    statusOptimal: string;
    statusBalanced: string;
    statusCongested: string;
    paletteTitle: string;
    placeBtn: string;
    selectedControls: string;
    noSelectionHint: string;
    rotateBtn: string;
    duplicateBtn: string;
    deleteBtn: string;
    clearRoomBtn: string;
    nudgeLabel: string;
    diagnosticsTitle: string;
    allClearText: string;
    collisionAlert: string;
    clearanceAlert: string;
    roomBomTitle: string;
    roomBomEmpty: string;
    syncToBomBtn: string;
    syncedNotice: string;
    itemsPlaced: string;
    dragHint: string;
    activeFinishLabel: string;
    editFinishLink: string;
    noSavedYet: string;
    loadBtn: string;
  };
  materials: {
    eyebrow: string;
    title: string;
    subtitle: string;
    woodTitle: string;
    fabricTitle: string;
    boardTitle: string;
    combinedMultiplier: string;
    leadTimeLabel: string;
    weeksSuffix: string;
    sampleSofaLabel: string;
    sampleTableLabel: string;
    renovationEyebrow: string;
    renovationTitle: string;
    renovationSubtitle: string;
    beforeBadge: string;
    afterBadge: string;
    splitBefore: string;
    splitHalf: string;
    splitAfter: string;
    spec1Title: string;
    spec1Desc: string;
    spec2Title: string;
    spec2Desc: string;
    spec3Title: string;
    spec3Desc: string;
    spec4Title: string;
    spec4Desc: string;
  };
  tradeoff: {
    eyebrow: string;
    title: string;
    subtitle: string;
    areaBadgePrefix: string;
    tierHeading: string;
    kelvinTitle: string;
    kelvinSubtitle: string;
    kelvinCandlelight: string;
    kelvinAtelier: string;
    kelvinDaylight: string;
    criLabel: string;
    melanopicLabel: string;
    swatchPreviewTitle: string;
    solverTitle: string;
    solverSubtitle: string;
    targetBudgetLabel: string;
    autoFitBtn: string;
    underBudgetPrefix: string;
    shortfallPrefix: string;
    appliedNotice: string;
    metricCostPerM2: string;
    metricSurfaceTotal: string;
    metricEmbodiedCarbon: string;
    metricLeadTime: string;
    metricDurability: string;
    chartTitle: string;
    chartSubtitle: string;
    chartCostShare: string;
    chartCarbonShare: string;
    chartParetoTitle: string;
    includeInBoqLabel: string;
    includedStatus: string;
    excludedStatus: string;
    weeksUnit: string;
  };
  collection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    allCategory: string;
    categories: Record<string, string>;
    placeOnPlan: string;
    addToBom: string;
    addedNotice: string;
    dimensionsPrefix: string;
  };
  bom: {
    eyebrow: string;
    title: string;
    subtitle: string;
    syncFromRoom: string;
    exportCsv: string;
    printPdf: string;
    emptyTitle: string;
    emptyDesc: string;
    colItem: string;
    colFinish: string;
    colQty: string;
    colUnit: string;
    colTotal: string;
    subtotal: string;
    surfacesPackage: string;
    combinedSubtotal: string;
    installation: string;
    vat: string;
    grandTotal: string;
    depositLabel: string;
    carbonLeadNote: string;
    clientSectionTitle: string;
    clientName: string;
    clientContact: string;
    projectAddress: string;
    handoverQuarter: string;
    vietqrTitle: string;
    vietqrSubtitle: string;
    modeDeposit: string;
    modeFull: string;
    bankLabel: string;
    accountLabel: string;
    holderLabel: string;
    memoLabel: string;
    amountDueLabel: string;
    copyAccount: string;
    copyMemo: string;
    copied: string;
    downloadQr: string;
    reserveSlotBtn: string;
    reservedTitle: string;
    reservedDesc: string;
  };
  print: {
    docTitle: string;
    proposalCodeLabel: string;
    dateLabel: string;
    clientLabel: string;
    addressLabel: string;
    handoverLabel: string;
    spatialSummary: string;
    materialSchedule: string;
    bomSchedule: string;
    settlementTitle: string;
    signatureClient: string;
    signatureArchitect: string;
  };
  footer: {
    tagline: string;
    showroomLabel: string;
    showroomAddress: string;
    hoursLabel: string;
    hoursValue: string;
    contactLabel: string;
    rights: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    nav: {
      planner: '2D Planner',
      tradeoff: 'Cost & Carbon Lab',
      materials: 'Materials & Renovation',
      collection: 'Collection',
      bom: 'BOM & VietQR',
      printProposal: 'A4 Proposal',
      bomCountLabel: 'BOM',
    },
    hero: {
      eyebrow: 'COPENHAGEN × KYOTO × SAIGON — ATELIER 09',
      titleLine1: 'Architecture of',
      titleLine2: 'Quiet Living',
      subtitle:
        'Bespoke Scandinavian-Japanese furniture crafted in FSC solid timber and natural stonewashed linen. Compose your exact apartment layout on a millimeter-accurate 2D CAD floorplan with live walkway clearance and transparent itemized BOM.',
      ctaPlanner: 'Open 2D Room Planner',
      ctaMaterials: 'Material Swatch Studio',
      metricGridLabel: 'Millimeter CAD Grid',
      metricGridValue: '3.0 – 9.0m',
      metricWalkwayLabel: 'Ergonomic Clearance',
      metricWalkwayValue: '>= 60 cm',
      metricVocLabel: 'Natural Oil Finishes',
      metricVocValue: '0 g/L VOC',
      cardCaption: 'THAO DIEN PENTHOUSE — 39.96 m²',
      cardSub: 'Smoked Walnut · Belgian Oat Linen · 78.3% Open Circulation',
    },
    planner: {
      eyebrow: 'INTERACTIVE 2D ARCHITECTURAL CAD STUDIO',
      title: 'Millimeter Floorplan & Walkway Ergonomics',
      subtitle:
        'Configure your exact room dimensions, click to place bespoke pieces, drag directly across the 50mm architectural grid, rotate 90°, and audit live collision & 60cm walkway clearance before commissioning.',
      presetsLabel: 'Architectural Presets',
      savedDesignsLabel: 'Saved Plans',
      saveCurrent: 'Save Plan',
      savePlaceholder: 'Plan name (e.g. Sala Penthouse)...',
      exportSvg: 'Download .SVG',
      roomDimensions: 'Room Envelope',
      widthLabel: 'Width',
      depthLabel: 'Depth',
      areaLabel: 'Floor Area',
      footprintLabel: 'Solid Footprint',
      circulationLabel: 'Circulation',
      statusOptimal: 'Optimal Flow',
      statusBalanced: 'Balanced',
      statusCongested: 'Needs Spacing',
      paletteTitle: 'Bespoke Furniture Palette (10)',
      placeBtn: 'Place',
      selectedControls: 'Selected Piece Controls',
      noSelectionHint: 'Select any piece on the floorplan to drag, rotate 90°, nudge 10cm, or delete.',
      rotateBtn: 'Rotate 90°',
      duplicateBtn: 'Duplicate',
      deleteBtn: 'Remove',
      clearRoomBtn: 'Clear Floorplan',
      nudgeLabel: 'Nudge 10cm',
      diagnosticsTitle: 'Spatial Clearance Audit',
      allClearText: 'All solid pieces satisfy >= 60 cm walkway clearance with zero overlaps.',
      collisionAlert: 'Overlap detected',
      clearanceAlert: 'Tight walkway (< 60 cm)',
      roomBomTitle: 'Live Floorplan BOM',
      roomBomEmpty: 'Place furniture from the left palette or load a preset to compute live cost.',
      syncToBomBtn: 'Push Layout to BOM Proposal',
      syncedNotice: 'Room layout synced to BOM Proposal & VietQR.',
      itemsPlaced: 'pieces',
      dragHint: 'Drag pieces on canvas · Arrow keys nudge 5cm · R rotates 90°',
      activeFinishLabel: 'Active Material Pair',
      editFinishLink: 'Change finishes',
      noSavedYet: 'No saved plans yet',
      loadBtn: 'Load',
    },
    materials: {
      eyebrow: 'TACTILE SPECIFICATION & ARCHITECTURAL TRANSFORMATION',
      title: 'Timber, Textile & Turnkey Renovation Studio',
      subtitle:
        'Select your primary solid timber and upholstery pairing below. Pricing multipliers update across the 2D floorplan, collection catalog, and BOM settlement instantaneously.',
      woodTitle: 'Solid Timber Finishes',
      fabricTitle: 'Architectural Upholstery & Textiles',
      boardTitle: 'Active Specification Board',
      combinedMultiplier: 'Upholstered Piece Multiplier',
      leadTimeLabel: 'Atelier Craft Lead Time',
      weeksSuffix: 'weeks',
      sampleSofaLabel: 'L-Shaped Linen Sofa',
      sampleTableLabel: 'Solid Oak Dining Table',
      renovationEyebrow: 'BEFORE / AFTER ARCHITECTURAL TURNKEY',
      renovationTitle: 'Raw Concrete Shell to Warm Minimalist Sanctuary',
      renovationSubtitle:
        'Drag the architectural curtain across our Thao Dien riverside handover to inspect structural beam cladding, travertine limewash plaster, and custom joinery integration.',
      beforeBadge: 'BEFORE — RAW CONCRETE SHELL',
      afterBadge: 'AFTER — NORDIC ATELIER TURNKEY',
      splitBefore: 'Raw Shell',
      splitHalf: '50 / 50 Split',
      splitAfter: 'Completed',
      spec1Title: '8 Weeks Turnkey',
      spec1Desc: 'Off-site CNC mortise joinery minimizes on-site residence disruption.',
      spec2Title: '0 g/L VOC Plaster',
      spec2Desc: 'Breathable Italian mineral limewash regulates Saigon humidity naturally.',
      spec3Title: 'FSC Solid Timber',
      spec3Desc: 'Kiln-dried 8–10% moisture content calibrated for tropical climates.',
      spec4Title: '+14 dB Acoustic Calm',
      spec4Desc: 'Fluted timber slats, heavy flax drapes, and hand-loomed wool dampening.',
    },
    tradeoff: {
      eyebrow: 'CIRCADIAN LIGHTING & ARCHITECTURAL MATERIAL TRADEOFF LAB',
      title: 'Surface Cost, Embodied Carbon & Budget Auto-Fit Solver',
      subtitle:
        'Configure all 4 architectural surfaces across 3 Scandinavian material tiers, audition real-time circadian lighting from 2400K candlelight to 4000K Copenhagen north-light, and solve the optimal specification within your target budget.',
      areaBadgePrefix: 'Scaled to Active Room',
      tierHeading: '4 Architectural Surface Specifications',
      kelvinTitle: 'Circadian Lighting Kelvin Tuner',
      kelvinSubtitle: 'Live color-temperature rendering across selected wood, stone & limewash swatches',
      kelvinCandlelight: '2400K Candlelight',
      kelvinAtelier: '3000K Warm Atelier',
      kelvinDaylight: '4000K Daylight Studio',
      criLabel: 'Color Rendering',
      melanopicLabel: 'Melanopic EDI',
      swatchPreviewTitle: 'Live Architectural Elevation Swatch',
      solverTitle: 'Target Budget Auto-Fit Solver',
      solverSubtitle: 'Deterministic 81-state optimizer maximizes durability & aesthetic fidelity strictly under budget',
      targetBudgetLabel: 'Surface Finish Target Budget',
      autoFitBtn: 'Auto-Fit Best Spec Under Budget',
      underBudgetPrefix: 'Under target by',
      shortfallPrefix: 'Minimum Essential spec exceeds target by',
      appliedNotice: 'Optimal surface specification applied & synced to Turnkey BOQ.',
      metricCostPerM2: 'Turnkey Cost / m²',
      metricSurfaceTotal: 'Surface Package Total',
      metricEmbodiedCarbon: 'Embodied Carbon',
      metricLeadTime: 'Critical-Path Lead Time',
      metricDurability: 'Durability Index',
      chartTitle: 'Cost vs. Embodied Carbon Breakdown',
      chartSubtitle: 'Share of turnkey budget against upfront kg CO₂e footprint across the 4 interior surfaces',
      chartCostShare: 'Cost Share',
      chartCarbonShare: 'Carbon Share (kg CO₂e)',
      chartParetoTitle: 'Tier Pareto Envelope (Cost vs. Carbon)',
      includeInBoqLabel: 'Include Architectural Surfaces in Turnkey BOQ',
      includedStatus: 'Synced to BOQ',
      excludedStatus: 'Standalone Study',
      weeksUnit: 'weeks',
    },
    collection: {
      eyebrow: 'CURATED ARCHITECTURAL OBJECTS',
      title: 'The 10-Piece Bespoke Collection',
      subtitle:
        'Every object is crafted to order in your chosen timber and textile specification. Add directly onto the 2D room planner or compile into your itemized interior BOM.',
      allCategory: 'All Pieces (10)',
      categories: {
        living: 'Living',
        dining: 'Dining',
        bedroom: 'Bedroom',
        storage: 'Storage',
        lighting: 'Lighting',
        textile: 'Textile',
        study: 'Study',
      },
      placeOnPlan: 'Place on 2D Plan',
      addToBom: 'Add to BOM',
      addedNotice: 'Added to BOM',
      dimensionsPrefix: 'Dims',
    },
    bom: {
      eyebrow: 'ITEMIZED PROPOSAL, CSV EXPORT & VIETQR SETTLEMENT',
      title: 'Interior Bill of Materials & Bespoke Deposit',
      subtitle:
        'Review your itemized specification, export an Excel-ready UTF-8 BOM CSV, print an A4 architectural proposal PDF, or settle your 30% production deposit instantly via Techcombank VietQR.',
      syncFromRoom: 'Import from 2D Plan',
      exportCsv: 'Export UTF-8 CSV',
      printPdf: 'Print A4 Proposal PDF',
      emptyTitle: 'Your Interior BOM is Empty',
      emptyDesc: 'Import pieces directly from your 2D floorplan or add items from the bespoke collection.',
      colItem: 'Furniture Piece & SKU',
      colFinish: 'Material Spec',
      colQty: 'Qty',
      colUnit: 'Unit Price',
      colTotal: 'Line Total',
      subtotal: 'Bespoke Furniture Subtotal',
      surfacesPackage: 'Architectural Surface Finishes Package',
      combinedSubtotal: 'Combined Turnkey Subtotal',
      installation: 'White-Glove Installation & Leveling (6%)',
      vat: 'Architectural VAT (8%)',
      grandTotal: 'Total Project Investment',
      depositLabel: '30% Bespoke Production Deposit',
      carbonLeadNote: 'Turnkey Carbon & Critical Path',
      clientSectionTitle: 'Project & Client Proposal Header',
      clientName: 'Client / Architect Name',
      clientContact: 'Phone or Email',
      projectAddress: 'Residence / Project Address',
      handoverQuarter: 'Target Move-In',
      vietqrTitle: 'Techcombank VietQR Settlement',
      vietqrSubtitle: 'NAPAS 247 dynamic EMVCo QR — scans in any Vietnamese banking app',
      modeDeposit: '30% Deposit',
      modeFull: '100% Full',
      bankLabel: 'Bank',
      accountLabel: 'Account Number',
      holderLabel: 'Beneficiary',
      memoLabel: 'Transfer Memo',
      amountDueLabel: 'Amount to Settle',
      copyAccount: 'Copy Account',
      copyMemo: 'Copy Memo',
      copied: 'Copied',
      downloadQr: 'Save QR .SVG',
      reserveSlotBtn: 'Confirm Architectural Proposal',
      reservedTitle: 'Proposal Recorded — Joinery Slot Held for 72 Hours',
      reservedDesc:
        'Your proposal code and BOM specification are locked. Complete the VietQR transfer or print the A4 proposal for architectural review.',
    },
    print: {
      docTitle: 'ARCHITECTURAL INTERIOR DESIGN & FURNITURE PROPOSAL',
      proposalCodeLabel: 'Proposal Reference',
      dateLabel: 'Issue Date',
      clientLabel: 'Prepared For',
      addressLabel: 'Project Site',
      handoverLabel: 'Target Handover',
      spatialSummary: '01 · 2D Spatial Floorplan & Ergonomic Audit',
      materialSchedule: '02 · Curated Timber & Upholstery Schedule',
      bomSchedule: '03 · Itemized Bill of Materials (BOM)',
      settlementTitle: '04 · Production Deposit Settlement (Techcombank VietQR)',
      signatureClient: 'Client Approval',
      signatureArchitect: 'Principal Architect — Nordic Atelier',
    },
    footer: {
      tagline:
        'Nordic Atelier crafts serene Scandinavian-Japanese residential environments and bespoke solid-timber furniture engineered for enduring architectural calm.',
      showroomLabel: 'Saigon Private Gallery',
      showroomAddress: '42 Xuan Thuy, Thao Dien, Thu Duc City, Ho Chi Minh City',
      hoursLabel: 'By Private Appointment',
      hoursValue: 'Tue – Sun · 09:30 – 19:00',
      contactLabel: 'Architectural Concierge',
      rights: 'Nordic Atelier — Engineered by TVT Studio (Truong Van Tinh). All dimensions metric.',
    },
  },
  vi: {
    nav: {
      planner: 'Mặt Bằng 2D',
      tradeoff: 'Chi Phí & Carbon',
      materials: 'Vật Liệu & Cải Tạo',
      collection: 'Bộ Sưu Tập',
      bom: 'Dự Toán & VietQR',
      printProposal: 'In Hồ Sơ A4',
      bomCountLabel: 'BOM',
    },
    hero: {
      eyebrow: 'COPENHAGEN × KYOTO × SÀI GÒN — ATELIER 09',
      titleLine1: 'Kiến Trúc Của',
      titleLine2: 'Không Gian Tĩnh Lặng',
      subtitle:
        'Nội thất chế tác theo yêu cầu phong cách Bắc Âu – Nhật Bản từ gỗ nguyên khối chuẩn FSC và vải lanh Bỉ tự nhiên. Tự tay bố trí căn hộ trên bản vẽ mặt bằng 2D chuẩn milimét với kiểm tra lối đi 60cm và bảng dự toán BOM minh bạch.',
      ctaPlanner: 'Mở Bản Vẽ Mặt Bằng 2D',
      ctaMaterials: 'Bảng Mẫu Vật Liệu',
      metricGridLabel: 'Lưới CAD Milimét',
      metricGridValue: '3.0 – 9.0m',
      metricWalkwayLabel: 'Lối Đi Chuẩn Công Thái',
      metricWalkwayValue: '>= 60 cm',
      metricVocLabel: 'Dầu Lau Tự Nhiên',
      metricVocValue: '0 g/L VOC',
      cardCaption: 'PENTHOUSE THẢO ĐIỀN — 39.96 m²',
      cardSub: 'Gỗ Óc Chó Hun Khói · Vải Lanh Yến Mạch · 78.3% Không Gian Thoáng',
    },
    planner: {
      eyebrow: 'PHÒNG THIẾT KẾ MẶT BẰNG 2D CAD TƯƠNG TÁC',
      title: 'Bản Vẽ Milimét & Kiểm Định Lối Đi Thông Thoáng',
      subtitle:
        'Tùy chỉnh chính xác kích thước phòng, chạm để đặt 10 mẫu nội thất chế tác, kéo thả mượt trên lưới 50mm, xoay 90° và tự động cảnh báo va chạm cũng như khoảng hở lối đi dưới 60cm theo thời gian thực.',
      presetsLabel: 'Bố Cục Mẫu Kiến Trúc',
      savedDesignsLabel: 'Bản Vẽ Đã Lưu',
      saveCurrent: 'Lưu Bản Vẽ',
      savePlaceholder: 'Tên phương án (vd: Căn hộ Sala)...',
      exportSvg: 'Tải File .SVG',
      roomDimensions: 'Khung Kích Thước Phòng',
      widthLabel: 'Chiều Rộng',
      depthLabel: 'Chiều Sâu',
      areaLabel: 'Diện Tích Sàn',
      footprintLabel: 'Diện Tích Đồ Gỗ',
      circulationLabel: 'Tỷ Lệ Lưu Thông',
      statusOptimal: 'Lưu Thông Tối Ưu',
      statusBalanced: 'Cân Bằng',
      statusCongested: 'Cần Giãn Khoảng Cách',
      paletteTitle: 'Danh Mục Nội Thất Chế Tác (10)',
      placeBtn: 'Đặt',
      selectedControls: 'Điều Khiển Món Đang Chọn',
      noSelectionHint: 'Chọn một món nội thất trên mặt bằng để kéo thả, xoay 90°, dịch 10cm hoặc xóa.',
      rotateBtn: 'Xoay 90°',
      duplicateBtn: 'Nhân Bản',
      deleteBtn: 'Xóa',
      clearRoomBtn: 'Làm Trống Phòng',
      nudgeLabel: 'Dịch Chuyển 10cm',
      diagnosticsTitle: 'Kiểm Định Khoảng Hở Lối Đi',
      allClearText: 'Tất cả đồ nội thất đạt lối đi >= 60 cm và không có điểm giao cắt.',
      collisionAlert: 'Phát hiện va chạm',
      clearanceAlert: 'Lối đi hẹp (< 60 cm)',
      roomBomTitle: 'Dự Toán Nhanh Theo Mặt Bằng',
      roomBomEmpty: 'Đặt nội thất từ cột bên trái hoặc chọn mẫu kiến trúc để tính chi phí trực tiếp.',
      syncToBomBtn: 'Chuyển Sang Bảng Dự Toán BOM',
      syncedNotice: 'Đã đồng bộ mặt bằng vào Dự Toán BOM & VietQR.',
      itemsPlaced: 'món',
      dragHint: 'Kéo thả trực tiếp · Phím mũi tên dịch 5cm · Phím R xoay 90°',
      activeFinishLabel: 'Cặp Vật Liệu Đang Áp Dụng',
      editFinishLink: 'Đổi vật liệu',
      noSavedYet: 'Chưa có bản vẽ lưu',
      loadBtn: 'Mở',
    },
    materials: {
      eyebrow: 'BẢNG MẪU VẬT LIỆU & CẢI TẠO KHÔNG GIAN TRỌN GÓI',
      title: 'Phòng Mẫu Gỗ, Vải & Cải Tạo Căn Hộ Thực Tế',
      subtitle:
        'Lựa chọn hệ gỗ nguyên khối và chất liệu bọc yêu thích bên dưới. Hệ số đơn giá sẽ tự động cập nhật ngay lập tức trên mặt bằng 2D, bộ sưu tập và bảng dự toán BOM.',
      woodTitle: 'Hệ Gỗ Nguyên Khối',
      fabricTitle: 'Vải Dệt & Da Thảo Mộc',
      boardTitle: 'Bảng Phối Vật Liệu Đang Chọn',
      combinedMultiplier: 'Hệ Số Đơn Giá Nội Thất Bọc',
      leadTimeLabel: 'Thời Gian Chế Tác Xưởng',
      weeksSuffix: 'tuần',
      sampleSofaLabel: 'Sofa Góc Chữ L Vải Lanh',
      sampleTableLabel: 'Bàn Ăn Gỗ Nguyên Khối',
      renovationEyebrow: 'SO SÁNH TRƯỚC / SAU CẢI TẠO',
      renovationTitle: 'Từ Bàn Giao Thô Bê Tông Đến Không Gian Tối Giản Ấm Áp',
      renovationSubtitle:
        'Kéo thanh trượt kiến trúc trên công trình Thảo Điền để đối chiếu quá trình bọc dầm gỗ sồi, sơn hiệu ứng vôi Travertine và lắp đặt hệ nội thất may đo.',
      beforeBadge: 'TRƯỚC — BÀN GIAO THÔ BÊ TÔNG',
      afterBadge: 'SAU — HOÀN THIỆN NORDIC ATELIER',
      splitBefore: 'Hiện Trạng Thô',
      splitHalf: 'Chia Đôi 50/50',
      splitAfter: 'Hoàn Thiện',
      spec1Title: '8 Tuần Chìa Khóa Trao Tay',
      spec1Desc: 'Gia công mộng gỗ CNC tại xưởng giúp rút ngắn tối đa thi công tại căn hộ.',
      spec2Title: 'Sơn Vôi Khoáng 0 g/L VOC',
      spec2Desc: 'Vữa hiệu ứng khoáng Ý tự điều tiết độ ẩm khí hậu nhiệt đới Sài Gòn.',
      spec3Title: 'Gỗ Nguyên Khối FSC',
      spec3Desc: 'Sấy chuẩn độ ẩm 8–10% chống cong vênh, ổn định trọn đời.',
      spec4Title: 'Tiêu Âm +14 dB',
      spec4Desc: 'Kết hợp hệ nan gỗ dọc, rèm lanh nặng và thảm len dệt tay nguyên bản.',
    },
    tradeoff: {
      eyebrow: 'PHÒNG PHÂN TÍCH ÁNH SÁNG SINH HỌC & TỐI ƯU CHI PHÍ / CARBON VẬT LIỆU',
      title: 'Phân Tích Chi Phí, Phát Thải Carbon & Giải Pháp Khớp Ngân Sách',
      subtitle:
        'So sánh 4 bề mặt kiến trúc qua 3 phân khúc vật liệu Bắc Âu, mô phỏng ánh sáng sinh học trực tiếp từ 2400K ánh nến đến 4000K ban ngày, và tự động chọn phối hợp bền đẹp nhất nằm gọn trong ngân sách mục tiêu.',
      areaBadgePrefix: 'Tính Theo Mặt Bằng Hiện Tại',
      tierHeading: '4 Hạng Mục Bề Mặt Kiến Trúc',
      kelvinTitle: 'Bộ Chỉnh Nhiệt Độ Màu Sinh Học (Kelvin)',
      kelvinSubtitle: 'Phản ánh sắc độ thực tế của gỗ, đá Travertine & tường vữa khoáng theo nhiệt màu',
      kelvinCandlelight: '2400K Ánh Nến',
      kelvinAtelier: '3000K Atelier Ấm',
      kelvinDaylight: '4000K Ban Ngày',
      criLabel: 'Chỉ Số Hoàn Màu',
      melanopicLabel: 'Tỷ Lệ Nhịp Sinh Học',
      swatchPreviewTitle: 'Mô Phỏng Mặt Đứng Vật Liệu Trực Tiếp',
      solverTitle: 'Bộ Giải Khớp Ngân Sách Tự Động',
      solverSubtitle: 'Thuật toán tối ưu 81 tổ hợp chọn phối vật liệu bền đẹp tối đa không vượt trần ngân sách',
      targetBudgetLabel: 'Ngân Sách Mục Tiêu Cho Vật Liệu Hoàn Thiện',
      autoFitBtn: 'Tự Động Tối Ưu Khớp Ngân Sách',
      underBudgetPrefix: 'Dưới ngân sách',
      shortfallPrefix: 'Mức Essential tối thiểu vượt ngân sách',
      appliedNotice: 'Đã áp dụng cấu hình vật liệu tối ưu và đồng bộ vào Dự Toán BOQ.',
      metricCostPerM2: 'Đơn Giá Hoàn Thiện / m²',
      metricSurfaceTotal: 'Tổng Gói Vật Liệu Bề Mặt',
      metricEmbodiedCarbon: 'Carbon Hàm Ẩn',
      metricLeadTime: 'Tiến Độ Đường Găng',
      metricDurability: 'Độ Bền Kiến Trúc',
      chartTitle: 'Phân Tích Tỷ Trọng Chi Phí & Carbon Hàm Ẩn',
      chartSubtitle: 'Đối chiếu tỷ trọng chi phí thi công và phát thải kg CO₂e trên cả 4 nhóm bề mặt nội thất',
      chartCostShare: 'Tỷ Trọng Chi Phí',
      chartCarbonShare: 'Tỷ Trọng Carbon (kg CO₂e)',
      chartParetoTitle: 'Đường Biên Pareto 3 Phân Khúc (Chi Phí / Carbon)',
      includeInBoqLabel: 'Cộng Gói Vật Liệu Bề Mặt Vào Dự Toán BOQ',
      includedStatus: 'Đang Đồng Bộ BOQ',
      excludedStatus: 'Phân Tích Độc Lập',
      weeksUnit: 'tuần',
    },
    collection: {
      eyebrow: 'TÁC PHẨM NỘI THẤT KIẾN TRÚC',
      title: 'Bộ Sưu Tập 10 Thiết Kế May Đo',
      subtitle:
        'Mỗi sản phẩm được chế tác riêng theo cặp gỗ và vải bạn lựa chọn. Đặt ngay lên bản vẽ mặt bằng 2D hoặc thêm vào bảng dự toán chi tiết.',
      allCategory: 'Tất Cả (10)',
      categories: {
        living: 'Phòng Khách',
        dining: 'Phòng Ăn',
        bedroom: 'Phòng Ngủ',
        storage: 'Hệ Tủ Kệ',
        lighting: 'Ánh Sáng',
        textile: 'Thảm Dệt',
        study: 'Làm Việc',
      },
      placeOnPlan: 'Đặt Lên Mặt Bằng',
      addToBom: 'Thêm Vào BOM',
      addedNotice: 'Đã thêm vào BOM',
      dimensionsPrefix: 'KT',
    },
    bom: {
      eyebrow: 'BẢNG DỰ TOÁN CHI TIẾT, XUẤT CSV & THANH TOÁN VIETQR',
      title: 'Bảng Dự Toán BOM & Đặt Cọc Chế Tác',
      subtitle:
        'Kiểm tra từng hạng mục nội thất, tải file CSV chuẩn UTF-8 BOM mở ngay trên Excel, in hồ sơ thiết kế chuẩn khổ A4 PDF hoặc đặt cọc 30% qua mã Techcombank VietQR.',
      syncFromRoom: 'Lấy Từ Mặt Bằng 2D',
      exportCsv: 'Xuất CSV (UTF-8 BOM)',
      printPdf: 'In Hồ Sơ A4 PDF',
      emptyTitle: 'Bảng Dự Toán Đang Trống',
      emptyDesc: 'Hãy đồng bộ đồ nội thất từ bản vẽ 2D hoặc chọn thêm từ bộ sưu tập bên trên.',
      colItem: 'Hạng Mục & Mã SKU',
      colFinish: 'Quy Cách Vật Liệu',
      colQty: 'SL',
      colUnit: 'Đơn Giá',
      colTotal: 'Thành Tiền',
      subtotal: 'Tạm Tính Nội Thất Chế Tác',
      surfacesPackage: 'Gói Vật Liệu Hoàn Thiện Bề Mặt',
      combinedSubtotal: 'Tổng Tạm Tính Chìa Khóa Trao Tay',
      installation: 'Vận Chuyển & Lắp Đặt Kiến Trúc (6%)',
      vat: 'Thuế GTGT (8%)',
      grandTotal: 'Tổng Giá Trị Dự Toán',
      depositLabel: 'Đặt Cọc Sản Xuất (30%)',
      carbonLeadNote: 'Carbon Hàm Ẩn & Tiến Độ Đường Găng',
      clientSectionTitle: 'Thông Tin Hồ Sơ Đề Xuất Khách Hàng',
      clientName: 'Tên Khách Hàng / Kiến Trúc Sư',
      clientContact: 'Số Điện Thoại hoặc Email',
      projectAddress: 'Địa Chỉ Căn Hộ / Công Trình',
      handoverQuarter: 'Dự Kiến Bàn Giao',
      vietqrTitle: 'Thanh Toán Techcombank VietQR',
      vietqrSubtitle: 'Mã EMVCo NAPAS 247 chuẩn động — quét trực tiếp mọi ứng dụng ngân hàng',
      modeDeposit: 'Cọc 30%',
      modeFull: 'Thanh Toán 100%',
      bankLabel: 'Ngân Hàng',
      accountLabel: 'Số Tài Khoản',
      holderLabel: 'Chủ Tài Khoản',
      memoLabel: 'Nội Dung Chuyển Khoản',
      amountDueLabel: 'Số Tiền Thanh Toán',
      copyAccount: 'Chép STK',
      copyMemo: 'Chép Nội Dung',
      copied: 'Đã chép',
      downloadQr: 'Tải Mã QR .SVG',
      reserveSlotBtn: 'Xác Nhận Hồ Sơ Dự Toán',
      reservedTitle: 'Đã Ghi Nhận Hồ Sơ — Giữ Lịch Xưởng Mộc 72 Giờ',
      reservedDesc:
        'Mã đề xuất và quy cách vật liệu đã được chốt. Quý khách có thể quét VietQR đặt cọc hoặc bấm In Hồ Sơ A4 PDF để lưu trữ.',
    },
    print: {
      docTitle: 'HỒ SƠ ĐỀ XUẤT THIẾT KẾ NỘI THẤT & DỰ TOÁN CHẾ TÁC',
      proposalCodeLabel: 'Mã Hồ Sơ',
      dateLabel: 'Ngày Lập',
      clientLabel: 'Kính Gửi',
      addressLabel: 'Địa Điểm Công Trình',
      handoverLabel: 'Tiến Độ Bàn Giao',
      spatialSummary: '01 · Mặt Bằng Bố Trí 2D & Kiểm Định Lưu Thông',
      materialSchedule: '02 · Bảng Quy Cách Gỗ & Vật Liệu Bọc',
      bomSchedule: '03 · Bảng Dự Toán Chi Tiết (BOM)',
      settlementTitle: '04 · Thông Tin Đặt Cọc Sản Xuất (Techcombank VietQR)',
      signatureClient: 'Xác Nhận Của Chủ Đầu Tư',
      signatureArchitect: 'Kiến Trúc Sư Chủ Trì — Nordic Atelier',
    },
    footer: {
      tagline:
        'Nordic Atelier kiến tạo không gian sống tinh giản Bắc Âu – Nhật Bản cùng dòng nội thất gỗ nguyên khối chế tác bền vững theo thời gian.',
      showroomLabel: 'Gallery Riêng Tư Sài Gòn',
      showroomAddress: '42 Xuân Thủy, Thảo Điền, TP. Thủ Đức, TP. Hồ Chí Minh',
      hoursLabel: 'Đón Tiếp Theo Lịch Hẹn',
      hoursValue: 'Thứ 3 – Chủ Nhật · 09:30 – 19:00',
      contactLabel: 'Tư Vấn Kiến Trúc',
      rights: 'Nordic Atelier — Phát triển bởi TVT Studio (Trương Văn Tình). Hệ đo lường chuẩn mét.',
    },
  },
};
