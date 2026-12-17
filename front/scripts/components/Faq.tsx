import { useState, ReactNode } from "react";

type Question = { question: string; answer: ReactNode };

const QUESTIONS: Question[] = [
  {
    question: "Heu ... Où coller ce lien ?",
    answer: (
      <>
        <p>Il faut chercher dans votre agenda favori la fonctionnalité "Ajouter à partir d'une URL".</p>
        <p>Par exemple sur Google dans les préférences :</p>
        <img
          src={new URL("../../assets/img/import-calendar-preferences.jpg", import.meta.url).toString()}
          className="img-fluid shadow my-4 rounded mx-auto d-block"
          alt="Google Agenda : ajouter un agenda à partir d'une URL depuis les préférences"
        />
        <p>ou sur l'écran principal :</p>
        <img
          src={new URL("../../assets/img/import-calendar.jpg", import.meta.url).toString()}
          className="img-fluid shadow my-4 rounded mx-auto d-block"
          alt="Google Agenda : ajouter un agenda à partir d'une URL depuis l'écran principal"
        />
        <p className="mb-0">
          NB: Cette section s'améliorera avec vos retours. Vous pouvez{" "}
          <a href="https://augustin-riedinger.fr/contact" target="_blank">
            me contacter
          </a>{" "}
          pour obtenir de l'aide.
        </p>
      </>
    ),
  },
  {
    question: "Quel modèle météo est utilisé ?",
    answer: (
      <>
        <p>
          Les prévisions viennent d'
          <a href="https://open-meteo.com" target="_blank">
            Open-Meteo
          </a>
          , un service open source qui rassemble les modèles des grands services météo (Météo-France, Centre européen,
          services allemand, américain…). Pour chaque lieu et chaque échéance, il choisit automatiquement le modèle le
          plus précis disponible.
        </p>
        <p>En France, cela donne :</p>
        <div className="table-responsive">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Échéance</th>
                <th>Modèle</th>
                <th>Maille</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>0 à ~2,5 jours</td>
                <td>AROME France HD (Météo-France)</td>
                <td>1,3 km</td>
              </tr>
              <tr>
                <td>~2,5 à ~4,5 jours</td>
                <td>ARPEGE Europe (Météo-France)</td>
                <td>~10 km</td>
              </tr>
              <tr>
                <td>~4,5 à 14 jours</td>
                <td>ECMWF IFS (Centre européen)</td>
                <td>9 km</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mb-0">
          AROME, très fin, est le meilleur modèle disponible sur la France à courte échéance : il capte bien les effets
          locaux (brises thermiques, reliefs côtiers). Ailleurs, l'enchaînement peut différer, avec par exemple les
          modèles des services météo locaux.
        </p>
      </>
    ),
  },
  {
    question: "Jusqu'à quand va la prévision ?",
    answer: (
      <>
        <p>14 jours. Mais la fiabilité baisse avec l'échéance :</p>
        <ul>
          <li>
            <strong>1 à 3 jours</strong> : fiable, vous pouvez vous organiser.
          </li>
          <li>
            <strong>4 à 7 jours</strong> : une bonne tendance, mais horaires et force peuvent encore bouger.
          </li>
          <li>
            <strong>Au-delà</strong> : indicatif. Un créneau peut apparaître, disparaître ou se décaler d'une mise à
            jour à l'autre.
          </li>
        </ul>
        <p className="mb-0">Chaque événement contient un lien vers Windy pour vérifier la prévision en détail.</p>
      </>
    ),
  },
  {
    question: "À quelle fréquence est-elle mise à jour ?",
    answer: (
      <>
        <p>
          Les modèles sont recalculés plusieurs fois par jour : toutes les 3 h pour AROME, toutes les 6 h pour ARPEGE et
          ECMWF. Chaque nouveau calcul est disponible quelques heures plus tard. Wind Agenda ne garde rien en cache :
          chaque consultation de votre agenda récupère la dernière prévision disponible.
        </p>
        <p className="mb-0">
          C'est en revanche votre agenda qui décide quand il vient la chercher. Google Agenda le fait en général une
          fois toutes les 12 à 24 h, sans possibilité de forcer. Sur Apple Calendrier, vous pouvez choisir la fréquence
          dans les réglages de l'abonnement.
        </p>
      </>
    ),
  },
];

const Faq = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="accordion text-start" id="faq">
      {QUESTIONS.map(({ question, answer }, index) => {
        const isOpen = openIndex === index;
        return (
          <div className="accordion-item" key={question}>
            <h2 className="accordion-header">
              <button
                className={`accordion-button ${isOpen ? "" : "collapsed"}`}
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-${index}`}
                onClick={() => setOpenIndex(isOpen ? null : index)}
              >
                {question}
              </button>
            </h2>
            <div id={`faq-${index}`} className={`accordion-collapse collapse ${isOpen ? "show" : ""}`}>
              <div className="accordion-body">{answer}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Faq;
