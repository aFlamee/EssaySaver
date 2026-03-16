import { useI18n } from "../../../shared/i18n/useI18n";
import "./transparency.css";

export function TransparencyView() {
  const { t } = useI18n();

  return (
    <section className="app-view-shell">
      <p className="app-transparency-intro">{t("transparency.intro")}</p>

      <article className="app-transparency-copy">
        <h3>{t("transparency.workTitle")}</h3>
        <p>{t("transparency.workBody1")}</p>
        <p>{t("transparency.workBody2")}</p>

        <h3>{t("transparency.storageTitle")}</h3>
        <p>{t("transparency.storageBody1")}</p>
        <p>{t("transparency.storageBody2")}</p>
        <p>{t("transparency.permissionsIntro")}</p>
        <ul>
          <li>
            <strong>{t("transparency.permissionRepoTitle")}</strong>{" "}
            {t("transparency.permissionRepoBody")}
          </li>
          <li>
            <strong>{t("transparency.permissionDeleteRepoTitle")}</strong>{" "}
            {t("transparency.permissionDeleteRepoBody")}
          </li>
          <li>
            <strong>{t("transparency.permissionReadUserTitle")}</strong>{" "}
            {t("transparency.permissionReadUserBody")}
          </li>
        </ul>

        <h3>{t("transparency.protectionTitle")}</h3>
        <p>{t("transparency.protectionBody")}</p>

        <h3>{t("transparency.legalTitle")}</h3>
        <p>{t("transparency.legalBody")}</p>
      </article>
    </section>
  );
}
