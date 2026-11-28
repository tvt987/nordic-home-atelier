export type Language = 'en' | 'vi';

export interface Translations {
  nav: {
    planner: string;
    daylightLab: string;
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
  daylightLab: {
    eyebrow: string;
    title: string;
    subtitle: string;
    syncRoomBtn: string;
    studioPassBadge: string;
    studioAdvisoryBadge: string;
    moduleDaylightTitle: string;
    moduleDaylightSub: string;
    latitudeLabel: string;
    seasonLabel: string;
    seasonSummer: string;
    seasonEquinox: string;
    seasonWinter: string;
    orientationLabel: string;
    glazingLabel: string;
    roomWidthLabel: string;
    roomDepthLabel: string;
    ceilingHeightLabel: string;
    wwrLabel: string;
    metricDf: string;
    metricLux: string;
    metricDgp: string;
    metricCooling: string;
    recommendationTitle: string;
    contoursCaption: string;
    moduleNkbaTitle: string;
    moduleNkbaSub: string;
    nkbaPresetsLabel: string;
    nkbaIslandLabel: string;
    nkbaIslandHint: string;
    nkbaPerimeterLabel: string;
    nkbaAutoOptimizeBtn: string;
    nkbaOptimizedNotice: string;
    nkbaRuleLegend: string;
    moduleSabineTitle: string;
    moduleSabineSub: string;
    sabineFormulaLabel: string;
    sabineTargetBandLabel: string;
    sabineOakSlats: string;
    sabineBoucleDrapery: string;
    sabineWoolRug: string;
    sabineMicrocement: string;
    sabineBreakdownTitle: string;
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
      planner: '3D Penthouse',
      daylightLab: 'Daylight Lab',
      tradeoff: 'Cost & Carbon',
      materials: 'Materials',
      collection: 'Collection',
      bom: 'BOM & VietQR',
      printProposal: 'A4 Proposal',
      bomCountLabel: 'BOM',
    },
    hero: {
      eyebrow: 'v4.0 3D STUDIO · COPENHAGEN × KYOTO × SAIGON',
      titleLine1: 'Architecture of',
      titleLine2: 'Quiet Living',
      subtitle:
        'Bespoke Scandinavian-Japanese furniture crafted in FSC solid timber and natural stonewashed linen. Scrub live solar shadows across our 3D sunlit penthouse, drag sculpted furniture with AABB collision & NKBA floor lasers, and sync straight to 2D CAD & turnkey BOM.',
      ctaPlanner: 'Launch 3D Penthouse Studio',
      ctaMaterials: 'Material Swatch Studio',
      metricGridLabel: '3D Penthouse & CAD',
      metricGridValue: '9.6 × 6.8m',
      metricWalkwayLabel: 'Ergonomic Clearance',
      metricWalkwayValue: '>= 60 cm',
      metricVocLabel: 'Natural Oil Finishes',
      metricVocValue: '0 g/L VOC',
      cardCaption: 'THAO DIEN PENTHOUSE — 39.96 m²',
      cardSub: 'Copenhagen Oak · Ivory Bouclé · Live 3D Solar Shadows',
    },
    planner: {
      eyebrow: 'v4.0 LIVE 3D PENTHOUSE & ARCHITECTURAL CAD STUDIO',
      title: '3D Sunlit Penthouse Studio & Millimeter CAD',
      subtitle:
        'Scrub real-time sunlight from 06:00 Dawn to 21:00 Hygge Night across herringbone oak floors, drag 3D furniture & limestone island with live AABB collision & NKBA lasers, or step inside First-Person Walkthrough POV — synced 1:1 with 2D CAD & BOQ.',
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
    daylightLab: {
      eyebrow: 'v4.0 ARCHITECTURAL BUILDING-SCIENCE & ERGONOMICS STUDIO',
      title: 'Daylight Compass, NKBA Kitchen Ergonomics & Sabine Acoustics',
      subtitle:
        'Audit natural daylighting (BRE/EN 17037), Wienold glare probability (DGP), tropical vs. Nordic solar heat gain, NKBA kitchen work-triangle ergonomics, and Sabine RT60 reverberation time with full .NET 10 physics parity.',
      syncRoomBtn: 'Sync 2D Room Envelope',
      studioPassBadge: 'Building-Science Verified',
      studioAdvisoryBadge: 'Architectural Tuning Needed',
      moduleDaylightTitle: 'Architectural Daylight & Solar-Gain Compass',
      moduleDaylightSub: 'Live solar azimuth geometry, glazing SHGC cooling load, and interior lux contours',
      latitudeLabel: 'Latitude Climate',
      seasonLabel: 'Solar Season',
      seasonSummer: 'Summer Solstice',
      seasonEquinox: 'Equinox',
      seasonWinter: 'Winter Solstice',
      orientationLabel: 'Facade Orientation',
      glazingLabel: 'Architectural Glazing',
      roomWidthLabel: 'Facade Width',
      roomDepthLabel: 'Room Depth',
      ceilingHeightLabel: 'Ceiling Height',
      wwrLabel: 'Window-to-Wall Ratio (WWR)',
      metricDf: 'Daylight Factor (DF)',
      metricLux: 'Annual Illuminance',
      metricDgp: 'Glare Probability (DGP)',
      metricCooling: 'Solar Cooling Load',
      recommendationTitle: 'Architectural Envelope Verdict',
      contoursCaption: 'Room-Depth Daylight Lux Decay Contours',
      moduleNkbaTitle: 'NKBA Kitchen Work-Triangle Validator',
      moduleNkbaSub: 'Enforces 1.22–2.74m legs (4–9 ft), 4.0–7.9m perimeter (13–26 ft), and <= 30cm clearance',
      nkbaPresetsLabel: 'Architectural Kitchen Presets',
      nkbaIslandLabel: 'Island Obstruction (> 30cm)',
      nkbaIslandHint: 'Simulates an encroaching kitchen island blocking the work triangle path',
      nkbaPerimeterLabel: 'Total Work-Triangle Perimeter',
      nkbaAutoOptimizeBtn: 'Auto-Optimize to NKBA Spec',
      nkbaOptimizedNotice: 'Kitchen work-triangle projected into strict NKBA ERGONOMIC PASS.',
      nkbaRuleLegend: 'NKBA Spec: 1.22–2.74m / leg · 4.0–7.9m perimeter · <= 30cm island overlap',
      moduleSabineTitle: 'Sabine Acoustic Comfort (RT60)',
      moduleSabineSub: 'Material absorption balance targeting 0.35s–0.55s Scandinavian Calm living band',
      sabineFormulaLabel: 'RT60 = 0.161 × V / A',
      sabineTargetBandLabel: 'Target Band: 0.35s – 0.55s (Scandinavian Calm)',
      sabineOakSlats: 'Nordic Oak Acoustic Slats',
      sabineBoucleDrapery: 'Bouclé Drapery Coverage',
      sabineWoolRug: 'Hand-Loomed Wool Rug',
      sabineMicrocement: 'Exposed Microcement',
      sabineBreakdownTitle: 'Equivalent Absorption Breakdown (Sabins)',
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
      planner: 'Penthouse 3D',
      daylightLab: 'Ánh Sáng Lab',
      tradeoff: 'Chi Phí & Carbon',
      materials: 'Vật Liệu',
      collection: 'Bộ Sưu Tập',
      bom: 'Dự Toán',
      printProposal: 'In Hồ Sơ A4',
      bomCountLabel: 'BOM',
    },
    hero: {
      eyebrow: 'v4.0 3D STUDIO · COPENHAGEN × KYOTO × SÀI GÒN',
      titleLine1: 'Kiến Trúc Của',
      titleLine2: 'Không Gian Tĩnh Lặng',
      subtitle:
        'Nội thất chế tác theo yêu cầu phong cách Bắc Âu – Nhật Bản từ gỗ nguyên khối chuẩn FSC và vải lanh tự nhiên. Trượt nắng 3D thời gian thực qua sàn sồi xương cá, kéo thả nội thất 3D kèm kiểm định AABB & laser bếp NKBA đồng bộ 1:1 với bản vẽ 2D CAD.',
      ctaPlanner: 'Mở Studio Penthouse 3D',
      ctaMaterials: 'Bảng Mẫu Vật Liệu',
      metricGridLabel: 'Penthouse 3D & CAD',
      metricGridValue: '9.6 × 6.8m',
      metricWalkwayLabel: 'Lối Đi Chuẩn Công Thái',
      metricWalkwayValue: '>= 60 cm',
      metricVocLabel: 'Dầu Lau Tự Nhiên',
      metricVocValue: '0 g/L VOC',
      cardCaption: 'PENTHOUSE THẢO ĐIỀN — 39.96 m²',
      cardSub: 'Gỗ Sồi Copenhagen · Vải Bouclé Ngà · Nắng Bóng Đổ 3D',
    },
    planner: {
      eyebrow: 'v4.0 STUDIO PENTHOUSE 3D TRỰC TIẾP & MẶT BẰNG 2D CAD',
      title: 'Studio Penthouse 3D Ánh Nắng Thực & Bản Vẽ CAD',
      subtitle:
        'Trượt ánh nắng thực từ 06:00 Bình Minh đến 21:00 Đêm Hygge ấm áp, kéo trực tiếp đồ nội thất 3D & đảo bếp đá Travertine kèm cảnh báo va chạm AABB, tia laser NKBA và góc nhìn dạo bước First-Person POV.',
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
    daylightLab: {
      eyebrow: 'v4.0 PHÒNG KHOA HỌC KIẾN TRÚC & CÔNG THÁI HỌC KHÔNG GIAN',
      title: 'La Bàn Ánh Sáng, Tam Giác Bếp NKBA & Tiêu Âm Sabine RT60',
      subtitle:
        'Kiểm định hệ số chiếu sáng tự nhiên (BRE/EN 17037), xác suất chói lóa Wienold (DGP), tải nhiệt bức xạ Sài Gòn vs. Copenhagen, chuẩn công thái bếp NKBA và thời gian vang âm Sabine RT60 đồng nhất với API .NET 10.',
      syncRoomBtn: 'Đồng Bộ Kích Thước Phòng 2D',
      studioPassBadge: 'Đạt Chuẩn Khoa Học Kiến Trúc',
      studioAdvisoryBadge: 'Cần Hiệu Chỉnh Thông Số',
      moduleDaylightTitle: 'La Bàn Ánh Sáng Tự Nhiên & Bức Xạ Mặt Trời',
      moduleDaylightSub: 'Mô phỏng phương vị nắng trực tiếp, tải lạnh qua kính SHGC và đường đồng mức Lux',
      latitudeLabel: 'Vĩ Độ Khí Hậu',
      seasonLabel: 'Mùa Mặt Trời',
      seasonSummer: 'Hạ Chí',
      seasonEquinox: 'Xuân / Thu Phân',
      seasonWinter: 'Đông Chí',
      orientationLabel: 'Hướng Mặt Đứng Kính',
      glazingLabel: 'Hệ Kính Kiến Trúc',
      roomWidthLabel: 'Rộng Mặt Đứng',
      roomDepthLabel: 'Chiều Sâu Phòng',
      ceilingHeightLabel: 'Chiều Cao Trần',
      wwrLabel: 'Tỷ Lệ Kính / Tường (WWR)',
      metricDf: 'Hệ Số Sáng Tự Nhiên (DF)',
      metricLux: 'Độ Rọi Năm (Lux)',
      metricDgp: 'Xác Suất Chói Lóa (DGP)',
      metricCooling: 'Tải Nhiệt Làm Mát',
      recommendationTitle: 'Khuyến Nghị Vỏ Bao Che Kiến Trúc',
      contoursCaption: 'Phân Bố Suy Giảm Độ Rọi Theo Chiều Sâu Phòng',
      moduleNkbaTitle: 'Kiểm Định Tam Giác Công Thái Bếp NKBA',
      moduleNkbaSub: 'Chuẩn cạnh 1.22–2.74m (4–9 ft), chu vi 4.0–7.9m (13–26 ft), đảo bếp không lấn > 30cm',
      nkbaPresetsLabel: 'Bố Cục Bếp Mẫu Kiến Trúc',
      nkbaIslandLabel: 'Vật Cản Đảo Bếp (> 30cm)',
      nkbaIslandHint: 'Mô phỏng góc đảo bếp lấn vào đường di chuyển tam giác làm việc',
      nkbaPerimeterLabel: 'Tổng Chu Vi Tam Giác Bếp',
      nkbaAutoOptimizeBtn: 'Tự Động Tối Ưu Chuẩn NKBA',
      nkbaOptimizedNotice: 'Đã hiệu chỉnh 3 cạnh bếp và đảo bếp về chuẩn ERGONOMIC PASS.',
      nkbaRuleLegend: 'Chuẩn NKBA: 1.22–2.74m / cạnh · chu vi 4.0–7.9m · đảo bếp lấn <= 30cm',
      moduleSabineTitle: 'Tiện Nghi Âm Học Sabine (RT60)',
      moduleSabineSub: 'Phối hợp vật liệu hút âm nhắm tới dải tĩnh lặng Bắc Âu 0.35s–0.55s',
      sabineFormulaLabel: 'RT60 = 0.161 × V / A',
      sabineTargetBandLabel: 'Dải Chuẩn Phòng Khách: 0.35s – 0.55s (Tĩnh Lặng Bắc Âu)',
      sabineOakSlats: 'Nan Gỗ Sồi Tiêu Âm',
      sabineBoucleDrapery: 'Độ Phủ Rèm Vải Bouclé',
      sabineWoolRug: 'Thảm Len Dệt Tay',
      sabineMicrocement: 'Bề Mặt Microcement Thô',
      sabineBreakdownTitle: 'Phân Tích Diện Tích Hút Âm Tương Đương (Sabins)',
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
