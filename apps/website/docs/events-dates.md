# Events, facts, and dates

Person and family editors split their facts into **Events** (things that
happened: Birth, Death, Marriage, …) and **Facts** (attributes: Occupation,
Residence, Education, …). The same distinction applies in the full fact tab.

## Events versus facts

| Record  | Events                                                                                                                                                                                                                         | Facts                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Person  | Adoption, Baptism, Bar/Bas Mitzvah, Birth, Blessing, Burial, Census, Christening, Adult christening, Confirmation, Cremation, Death, Emigration, First communion, Graduation, Immigration, Naturalization, Ordination, Probate, Retirement, Will | Caste, Physical description, Education, Nationality, Number of children, Number of marriages, Occupation, Property, Religion, Residence, Social security number, Title |
| Family  | Annulment, Census, Divorce, Divorce filed, Engagement, Marriage bann, Marriage contract, Marriage license, Marriage, Marriage settlement                                                                                        | Number of children, Residence                                                                                      |

The **Add event** and **Add fact** menus show only the types allowed for that
record. Choosing a type creates the row immediately and opens an inline quick
editor with the date and the description (events) or value (facts). The row
has attachment badges, **Open in tab**, and a remove button. The full fact tab
is where you set a place, address, cause, agency, religious affiliation,
adoption details, and attachments.

## The full fact tab

- The type is shown as a label and cannot be changed after creation.
- **Did not happen** negates an event claim (for example `NO DEAT`). It is
  offered for event types.
- **Value** holds the description or attribute value.
- **Related family** links an Adoption, Birth, or Christening event to a
  family. An Adoption event also has **Adopted by** (Father, Mother, Both)
  and **Adoption phrase**.
- **Date** uses the date editor described below.
- **Place** shows the linked place and can open it, unlink it, create a new
  place by name, or attach an existing place.
- **Cause**, **Agency**, and **Religious affiliation** are free-text details.
- **Address** is the fact's private address (see
  [Places, addresses, and contacts](places.md)).
- **Notes**, **Source Citations**, **Media**, **Contacts**, and **Tasks** are
  the fact's attachment sections.
- **Delete** removes the fact.

## Dates

Every date uses one editor: a text field, a **Date type** select, and a
calendar control. The type select offers Exact, About, Before, After, Between,
From–to, Estimated, and Calculated. Between and From–to show start and end
fields. The calendar control offers Gregorian, Julian, French Republican, and
Hebrew calendars plus any custom calendar imported from a GEDCOM file; a date
has one calendar for its whole value, including both bounds of a range.

- The text field accepts structured numeric dates: a year, year and month,
  the operating system's regional day/month/year order, or ISO dates. Dates
  outside the Gregorian calendar use the calendar's month codes. Anything else
  is rejected with an **Invalid date** hint and the previous value is kept.
- A calendar popover is available for Gregorian dates; it has month and year
  navigation, **Today**, and **Clear**. The text field of a non-Gregorian date
  is cleared by editing its text.
- Free-text phrases, times of day, dual years, and BCE dates are not stored.
- A date with no value and no type selected is not saved; clearing all parts
  removes the date.

## Address

A fact has at most one private address: a multiline **Address** field plus
City, State / region, Postal code, and Country. Clearing all address fields
and saving removes the address. There is no separate address list or tab; a
person's address is a residence fact.
