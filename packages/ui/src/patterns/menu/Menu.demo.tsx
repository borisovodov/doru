import { useState } from 'react';
import { Baby, Heart, Pencil, Plus, Users, UserRoundPlus } from 'lucide-react';
import { Avatar } from '../../atoms/display/Avatar';
import { IconButton } from '../../atoms/icon-button/IconButton';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { Menu, type MenuEntry } from './Menu';
import { MenuButton } from './MenuButton';

const meta = {
  title: 'Patterns/Menu',
} satisfies DemoMeta;

export default meta;
type DemoCase = Demo;

function RelationStory() {
  const [open, setOpen] = useState(true);
  const [picked, setPicked] = useState('None');
  const [familyOpen, setFamilyOpen] = useState(false);

  const entries: MenuEntry[] = [
    {
      kind: 'item',
      id: 'child',
      label: 'Child',
      hint: 'Son or daughter',
      icon: <Baby size={14} aria-hidden="true" />,
      submenu: [
        {
          kind: 'item',
          id: 'olga',
          label: 'Olga Ivanova',
          media: <Avatar initials="OI" tone="female" size="sm" shape="circle" />,
          trailing: (
            <>
              <Baby size={12} aria-hidden="true" />1
            </>
          ),
          onSelect: () => setPicked('Child with Olga'),
        },
        {
          kind: 'item',
          id: 'no-partner',
          label: 'Without a partner',
          hint: 'Existing family',
          icon: <Users size={14} aria-hidden="true" />,
          onSelect: () => setPicked('Child without a partner'),
        },
        { kind: 'separator', id: 'new-family' },
        {
          kind: 'item',
          id: 'new-family-item',
          label: 'Without a partner',
          hint: 'New family',
          icon: <Plus size={14} aria-hidden="true" />,
          onSelect: () => setPicked('Child in a new family'),
        },
      ],
    },
    {
      kind: 'item',
      id: 'spouse',
      label: 'Spouse',
      hint: 'Husband, wife or partner',
      icon: <Heart size={14} aria-hidden="true" />,
      onSelect: () => setPicked('Spouse'),
    },
    {
      kind: 'item',
      id: 'parent',
      label: 'Parent',
      hint: 'Father or mother',
      icon: <Users size={14} aria-hidden="true" />,
      onSelect: () => setPicked('Parent'),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--doru-space-4)', alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', gap: 'var(--doru-space-2)' }}>
        <MenuButton
          id="demo-add-relative"
          label="Add relative"
          open={open}
          icon={<UserRoundPlus size={14} aria-hidden="true" />}
          onClick={() => setOpen((current) => !current)}
        />
        <IconButton label="Edit" size="sm" icon={<Pencil size={14} aria-hidden="true" />} />
      </div>
      <span style={{ color: 'var(--doru-fg-muted)', fontSize: 'var(--doru-font-size-sm)' }}>Picked: {picked}</span>
      {open ? (
        <Menu
          title="Add relative"
          subtitle="Ivan Ivanov"
          entries={entries}
          triggerId="demo-add-relative"
          onClose={() => setOpen(false)}
        />
      ) : null}
      <div style={{ display: 'flex', gap: 'var(--doru-space-2)' }}>
        <MenuButton
          id="demo-add-family"
          label="Add to family"
          open={familyOpen}
          icon={<UserRoundPlus size={14} aria-hidden="true" />}
          onClick={() => setFamilyOpen((current) => !current)}
        />
        <IconButton label="Edit family" size="sm" icon={<Pencil size={14} aria-hidden="true" />} />
      </div>
      {familyOpen ? (
        <Menu
          title="Add to family"
          subtitle="Ivan Ivanov & Maria Ivanova"
          entries={[
            {
              kind: 'item',
              id: 'family-child',
              label: 'Child',
              hint: 'Son or daughter',
              icon: <Baby size={14} aria-hidden="true" />,
              onSelect: () => setPicked('Family child'),
            },
            {
              kind: 'item',
              id: 'family-spouse',
              label: 'Spouse',
              hint: 'Husband, wife or partner',
              icon: <Heart size={14} aria-hidden="true" />,
              onSelect: () => setPicked('Family spouse'),
            },
          ]}
          triggerId="demo-add-family"
          onClose={() => setFamilyOpen(false)}
        />
      ) : null}
    </div>
  );
}

export const Relatives: DemoCase = {
  render: () => <RelationStory />,
};
