# Provinces and communes of Vietnam

`vietnam.json` holds the 34 provinces and cities, the 3,321 communes (xã, phường,
đặc khu) under them, and the names used before 1 July 2025 with the communes that
replaced them. Codes follow Decision 19/2025/QĐ-TTg.

Source: [Địa Chỉ Việt](https://diachiviet.com/du-lieu-mo/), open data on
administrative units, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
reduced to the columns used here. Its list of units before 1 July 2025 comes from
[thanglequoc/vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database)
(MIT, Copyright (c) 2021 Thang Le Quoc).

To renew it after a resolution takes effect: `node scripts/update-places.mjs`,
which also compares the codes with provinces.open-api.vn.

# Cemeteries

`cemeteries.json` holds the cemeteries and historic tombs marked on
[OpenStreetMap](https://www.openstreetmap.org/copyright) with a name, and the
middle of every commune. Data © OpenStreetMap contributors, available under the
[Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/); this
file is offered under the same licence. It is far from complete: Vietnam has more
than 3,000 martyrs' cemeteries, about 300 of them are on the open map. Tombs of
single families are left out.

`cemeteries-known.json` adds cemeteries by hand of which only the commune is
known, each with the page that names it. The app shows them at the middle of the
commune and says so. Add a line there, then run `node scripts/update-cemeteries.mjs`.
Do not copy places from Google Maps: its terms do not allow a list built from it.
