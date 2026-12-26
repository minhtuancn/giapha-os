import { useTranslations } from "next-intl";
import { Person } from "@/types";

interface PrintMemberListProps {
  persons: Person[];
}

export default function PrintMemberList({ persons }: PrintMemberListProps) {
  const t = useTranslations("printList");
  const printDate = new Date().toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="print-show hidden">
      <div style={{ fontFamily: "serif", padding: "0 1cm" }}>
        <h1
          style={{
            fontSize: "20pt",
            fontWeight: "bold",
            textAlign: "center",
            marginBottom: "4pt",
          }}
        >
          {t("title")}
        </h1>
        <p
          style={{
            textAlign: "center",
            fontSize: "10pt",
            color: "#666",
            marginBottom: "16pt",
          }}
        >
          {t("summary", { date: printDate, count: persons.length })}
        </p>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "9pt",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f5f0e8" }}>
              <th style={thStyle}>{t("index")}</th>
              <th style={thStyle}>{t("name")}</th>
              <th style={thStyle}>{t("birthYear")}</th>
              <th style={thStyle}>{t("deathYear")}</th>
              <th style={thStyle}>{t("genderLabel")}</th>
              <th style={thStyle}>{t("generation")}</th>
              <th style={{ ...thStyle, width: "30%" }}>{t("note")}</th>
            </tr>
          </thead>
          <tbody>
            {persons.map((person, index) => (
              <tr
                key={person.id}
                style={{ backgroundColor: index % 2 === 0 ? "#fff" : "#fafafa" }}
              >
                <td style={tdStyle}>{index + 1}</td>
                <td style={{ ...tdStyle, fontWeight: "600" }}>
                  {person.full_name}
                  {person.other_names ? (
                    <span style={{ fontWeight: "normal", color: "#666" }}>
                      {" "}
                      ({person.other_names})
                    </span>
                  ) : null}
                </td>
                <td style={{ ...tdStyle, textAlign: "center" }}>
                  {person.birth_year ?? "—"}
                </td>
                <td style={{ ...tdStyle, textAlign: "center" }}>
                  {person.death_year ?? (person.is_deceased ? "?" : "—")}
                </td>
                <td style={{ ...tdStyle, textAlign: "center" }}>
                  {t(`gender.${person.gender}`)}
                </td>
                <td style={{ ...tdStyle, textAlign: "center" }}>
                  {person.generation != null ? t("generationNumber", { generation: person.generation }) : "—"}
                </td>
                <td style={tdStyle}>{person.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const thStyle: React.CSSProperties = {
  border: "1px solid #ccc",
  padding: "6pt 8pt",
  textAlign: "left",
  fontWeight: "bold",
};

const tdStyle: React.CSSProperties = {
  border: "1px solid #ddd",
  padding: "5pt 8pt",
  verticalAlign: "top",
};
