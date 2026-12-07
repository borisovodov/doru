import type { CitationQuality } from '@doru/domain';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { nls } from '../../nls';
import { CITATION_QUALITY_OPTIONS } from './quality';

/** The editable citation fields, shared by the editor and the add form. */
export interface CitationFieldValues {
  page: string;
  text: string;
  quality: CitationQuality | '';
}

/** Page, quality and citation text of one citation. */
export function CitationFields({
  value,
  onChange,
}: {
  value: CitationFieldValues;
  onChange: (patch: Partial<CitationFieldValues>) => void;
}) {
  return (
    <>
      <FieldGrid columns={2}>
        <Field label={nls.t('features.tree.citation.page')}>
          <Input value={value.page} onChange={(event) => onChange({ page: event.target.value })} />
        </Field>
        <Field label={nls.t('features.tree.citation.quality')}>
          <Select
            value={value.quality}
            onChange={(event) =>
              onChange({
                quality: event.target.value === '' ? '' : (Number(event.target.value) as CitationQuality),
              })
            }
          >
            <option value="">{nls.t('features.tree.citation.quality.unset')}</option>
            {CITATION_QUALITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {nls.t(option.labelKey)}
              </option>
            ))}
          </Select>
        </Field>
      </FieldGrid>

      <Field label={nls.t('features.tree.citation.text')}>
        <Textarea rows={3} value={value.text} onChange={(event) => onChange({ text: event.target.value })} />
      </Field>
    </>
  );
}
