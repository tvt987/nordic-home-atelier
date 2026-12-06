import { lazy, Suspense } from 'react';
import type { FurnitureId } from '../engines/catalog';
import type {
  ConfigurationSnapshot,
  MeasurementUnit,
  NordicPackageId,
  RulerMeasurement,
} from '../engines/designPackages';
import type { FabricFinishId, WoodFinishId } from '../engines/materials';
import type {
  MaterialSpecEvaluation,
  SurfaceTierSelection,
  TurnkeyCombinedBoqSummary,
} from '../engines/materialOptimizerEngine';
import type { BomSummary, CurrencyCode } from '../engines/pricing';
import type {
  ArchitecturalPreset,
  PlacedFurniture,
  RoomDimensions,
  RoomMetrics,
} from '../engines/roomPlanner';
import type { Language, Translations } from '../i18n/translations';
import type { ClientProposalInfo } from './BomCheckoutSection';
import { CollectionSection } from './CollectionSection';
import { DaylightErgonomicsLab } from './DaylightErgonomicsLab';
import { DesignComparatorSection } from './DesignComparatorSection';
import { MaterialTradeoffLab } from './MaterialTradeoffLab';
import { RoomPlannerSection, type SavedRoomDesign } from './RoomPlannerSection';

const BomCheckoutSection = lazy(() =>
  import('./BomCheckoutSection').then((m) => ({ default: m.BomCheckoutSection }))
);
const PrintableProposal = lazy(() =>
  import('./PrintableProposal').then((m) => ({ default: m.PrintableProposal }))
);

export interface BelowFoldStudiosProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  room: RoomDimensions;
  onChangeRoom: (nextDims: RoomDimensions) => void;
  items: PlacedFurniture[];
  onChangeItems: (nextItems: PlacedFurniture[]) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  activePresetId: ArchitecturalPreset['id'] | 'custom';
  onLoadPreset: (preset: ArchitecturalPreset) => void;
  onPlaceFurniture: (catalogId: FurnitureId) => void;
  onPlaceFromCollection: (catalogId: FurnitureId) => void;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  metrics: RoomMetrics;
  savedDesigns: SavedRoomDesign[];
  onSaveDesign: (name: string) => void;
  onLoadSavedDesign: (design: SavedRoomDesign) => void;
  onDeleteSavedDesign: (id: string) => void;
  onSyncRoomToBom: () => void;
  solarHour: number;
  rulerMode: boolean;
  onToggleRulerMode: () => void;
  measurementUnit: MeasurementUnit;
  onChangeMeasurementUnit: (unit: MeasurementUnit) => void;
  measurements: RulerMeasurement[];
  onAddMeasurement: (m: RulerMeasurement) => void;
  onClearMeasurements: () => void;
  activePackageId: NordicPackageId | 'custom';
  onApplyPackage: (pkgId: NordicPackageId) => void;
  comparisonSlots: ConfigurationSnapshot[];
  onPinCurrentToSlot: (slotIndex: number) => void;
  onApplyComparisonSlot: (slot: ConfigurationSnapshot) => void;
  surfaceSelection: SurfaceTierSelection;
  onChangeSurfaceSelection: (nextSel: SurfaceTierSelection) => void;
  surfaceEval: MaterialSpecEvaluation;
  activeSurfaceForBoq: MaterialSpecEvaluation | null;
  kelvin: number;
  onChangeKelvin: (nextKelvin: number) => void;
  includeSurfacesInBom: boolean;
  onToggleIncludeSurfacesInBom: () => void;
  onAddToBom: (catalogId: FurnitureId) => void;
  proposalCode: string;
  activeProjectTitle: string;
  bomSummary: BomSummary;
  turnkeySummary: TurnkeyCombinedBoqSummary;
  onUpdateBomQty: (key: string, delta: number) => void;
  onRemoveBomLine: (key: string) => void;
  onPrintProposal: () => void;
  clientInfo: ClientProposalInfo;
  onChangeClientInfo: (next: ClientProposalInfo) => void;
  paymentMode: 'deposit' | 'full';
  onChangePaymentMode: (mode: 'deposit' | 'full') => void;
}

export function BelowFoldStudios(props: BelowFoldStudiosProps) {
  return (
    <>
      <div className="studio-cv-auto">
        <RoomPlannerSection
          t={props.t}
          lang={props.lang}
          currency={props.currency}
          room={props.room}
          onChangeRoom={props.onChangeRoom}
          items={props.items}
          onChangeItems={props.onChangeItems}
          selectedId={props.selectedId}
          onSelectId={props.onSelectId}
          activePresetId={props.activePresetId}
          onLoadPreset={props.onLoadPreset}
          onPlaceFurniture={props.onPlaceFurniture}
          woodId={props.woodId}
          fabricId={props.fabricId}
          metrics={props.metrics}
          savedDesigns={props.savedDesigns}
          onSaveDesign={props.onSaveDesign}
          onLoadSavedDesign={props.onLoadSavedDesign}
          onDeleteSavedDesign={props.onDeleteSavedDesign}
          onSyncRoomToBom={props.onSyncRoomToBom}
          solarHour={props.solarHour}
          rulerMode={props.rulerMode}
          onToggleRulerMode={props.onToggleRulerMode}
          measurementUnit={props.measurementUnit}
          onChangeMeasurementUnit={props.onChangeMeasurementUnit}
          measurements={props.measurements}
          onAddMeasurement={props.onAddMeasurement}
          onClearMeasurements={props.onClearMeasurements}
        />
      </div>

      <div className="studio-cv-auto">
        <DesignComparatorSection
          lang={props.lang}
          currency={props.currency}
          roomAreaM2={props.metrics.areaM2}
          items={props.items}
          activePackageId={props.activePackageId}
          onApplyPackage={props.onApplyPackage}
          comparisonSlots={props.comparisonSlots}
          onPinCurrentToSlot={props.onPinCurrentToSlot}
          onApplyComparisonSlot={props.onApplyComparisonSlot}
        />
      </div>

      <div className="studio-cv-auto">
        <DaylightErgonomicsLab t={props.t} lang={props.lang} activeRoom={props.room} />
      </div>

      <div className="studio-cv-auto">
        <MaterialTradeoffLab
          t={props.t}
          lang={props.lang}
          currency={props.currency}
          roomAreaM2={props.metrics.areaM2}
          selection={props.surfaceSelection}
          onChangeSelection={props.onChangeSurfaceSelection}
          evaluation={props.surfaceEval}
          kelvin={props.kelvin}
          onChangeKelvin={props.onChangeKelvin}
          includeInBoq={props.includeSurfacesInBom}
          onToggleIncludeInBoq={props.onToggleIncludeSurfacesInBom}
        />
      </div>

      <div className="studio-cv-auto">
        <CollectionSection
          t={props.t}
          lang={props.lang}
          currency={props.currency}
          woodId={props.woodId}
          fabricId={props.fabricId}
          onPlaceOnPlan={props.onPlaceFromCollection}
          onAddToBom={props.onAddToBom}
        />
      </div>

      <Suspense fallback={null}>
        <div className="studio-cv-auto">
          <BomCheckoutSection
            t={props.t}
            lang={props.lang}
            currency={props.currency}
            proposalCode={props.proposalCode}
            projectTitle={props.activeProjectTitle}
            bomSummary={props.bomSummary}
            turnkeySummary={props.turnkeySummary}
            surfaceEval={props.activeSurfaceForBoq}
            onUpdateQty={props.onUpdateBomQty}
            onRemoveLine={props.onRemoveBomLine}
            onSyncFromRoom={props.onSyncRoomToBom}
            onPrintProposal={props.onPrintProposal}
            clientInfo={props.clientInfo}
            onChangeClientInfo={props.onChangeClientInfo}
            paymentMode={props.paymentMode}
            onChangePaymentMode={props.onChangePaymentMode}
          />
        </div>

        <PrintableProposal
          t={props.t}
          lang={props.lang}
          currency={props.currency}
          proposalCode={props.proposalCode}
          projectTitle={props.activeProjectTitle}
          room={props.room}
          items={props.items}
          metrics={props.metrics}
          woodId={props.woodId}
          fabricId={props.fabricId}
          bomSummary={props.bomSummary}
          turnkeySummary={props.turnkeySummary}
          surfaceEval={props.activeSurfaceForBoq}
          clientInfo={props.clientInfo}
          paymentMode={props.paymentMode}
        />
      </Suspense>
    </>
  );
}
