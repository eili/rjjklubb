import React from 'react';
import { ClubConfig, PageTab } from '../types';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Clock
} from 'lucide-react';

interface ContactSectionProps {
  clubConfig: ClubConfig;
  onSelectTab: (tab: PageTab) => void;
  onOpenTrial: () => void;
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  clubConfig,
  onSelectTab,
  onOpenTrial,
}) => {

  return (
    <div className="bg-stone-50 text-stone-900 min-h-screen">
      {/* Top Banner */}
      <section className="bg-stone-900 text-stone-100 py-16 border-b border-stone-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-800 text-amber-400 text-xs font-semibold uppercase tracking-wider mb-4 border border-stone-700">
            <Phone className="w-3.5 h-3.5" />
            <span>Kontakt & Veiledning</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-4">
            Kontakt Oss
          </h1>
          <p className="text-stone-300 text-base sm:text-lg max-w-3xl leading-relaxed">
            Lurer du på noe om medlemskap, prøvetimer, alderstilpasning eller sommerleiren? 
            Vår kontaktperson og instruktører svarer gjerne på dine spørsmål.
          </p>
        </div>
      </section>

      {/* Main Contact Card */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 shadow-sm mb-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-7 space-y-6">
              <div>
                <span className="text-[10px] font-mono text-amber-700 font-bold uppercase tracking-wider block">
                  Klubbleder & Kontaktperson
                </span>
                <h3 className="font-heading text-2xl font-bold text-stone-900 mt-1">
                  {clubConfig.contactPerson.name}
                </h3>
                <p className="text-xs text-stone-500 font-medium">
                  {clubConfig.contactPerson.role}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs text-stone-700">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-stone-50 border border-stone-100">
                  <Phone className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <span className="text-stone-400 text-[10px] block">Telefon:</span>
                    <a href={`tel:${clubConfig.contactPerson.phone}`} className="font-bold text-stone-900 hover:text-amber-600">
                      {clubConfig.contactPerson.phone}
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-stone-50 border border-stone-100">
                  <Mail className="w-4 h-4 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-stone-400 text-[10px] block">E-post:</span>
                    <a href={`mailto:${clubConfig.contactPerson.email}`} className="font-bold text-stone-900 hover:text-amber-600 break-all">
                      {clubConfig.contactPerson.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-stone-50 border border-stone-100">
                  <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <span className="text-stone-400 text-[10px] block">Dojo-adresse:</span>
                    <span className="font-medium text-stone-900">
                      {clubConfig.dojoAddress.street}, {clubConfig.dojoAddress.city}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-stone-50 border border-stone-100">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <span className="text-stone-400 text-[10px] block">Svartid:</span>
                    <span className="font-medium text-stone-900">
                      Vanligvis innen 24 timer alle hverdager
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col justify-between gap-4 md:pt-6">
              {/* Vipps quick reference */}
              <div className="p-4 rounded-xl bg-[#ff5b24]/10 border border-[#ff5b24]/30 text-xs">
                <span className="font-bold text-[#ff5b24] block">Vippsnummer:</span>
                <span className="font-mono text-base font-extrabold text-stone-900">
                  #{clubConfig.vippsNumber}
                </span>
                <p className="text-[11px] text-stone-600 mt-1">
                  Merk alltid innbetaling med utøvers fulle navn.
                </p>
              </div>

              <button
                onClick={onOpenTrial}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider transition-all shadow cursor-pointer"
              >
                Meld på gratis prøvetime
              </button>
            </div>
          </div>
        </div>

        {/* FAQ section */}
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-sm">
          <h3 className="font-heading font-bold text-xl text-stone-900 mb-6">
            Ofte Stilte Spørsmål (FAQ)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-stone-600">
            <div className="space-y-1.5 p-4 rounded-xl bg-stone-50 border border-stone-100">
              <h4 className="font-bold text-stone-900 text-sm">
                Må jeg være i god form for å begynne?
              </h4>
              <p className="leading-relaxed">
                Nei! Hos oss får du funksjonell styrke og kommer i form med meningsfylt trening. 
                Du lærer bevegelse, koordinasjon, smertekontroll og kroppsbeherskelse i ditt eget tempo.
              </p>
            </div>

            <div className="space-y-1.5 p-4 rounded-xl bg-stone-50 border border-stone-100">
              <h4 className="font-bold text-stone-900 text-sm">
                Hva er aldersgrensen og treningstidene?
              </h4>
              <p className="leading-relaxed">
                Barnepartiene er fra 2. klasse (7–14 år) på tirsdager kl. 17:00 (nybegynnere/gult) og kl. 18:10 (oransje+). 
                Voksenpartiet er fra 15 år på torsdager kl. 19:30–21:00. Treningene følger skoleruta.
              </p>
            </div>

            <div className="space-y-1.5 p-4 rounded-xl bg-stone-50 border border-stone-100">
              <h4 className="font-bold text-stone-900 text-sm">
                Hva koster det – og finnes det støtteordning?
              </h4>
              <p className="leading-relaxed">
                Treningsavgiften er 600 kr pr. halvår for barn (7–14 år) og 750 kr pr. halvår for voksne (15+ år), 
                pluss årlig klubb- (100 kr) og forbundskontingent (180/250 kr). Har man behov for støtte til 
                kontingent/medlemsavgift, har vi støtteordning – ta kontakt med Kittel.
              </p>
            </div>

            <div className="space-y-1.5 p-4 rounded-xl bg-stone-50 border border-stone-100">
              <h4 className="font-bold text-stone-900 text-sm">
                Hvor holder klubben til, og hva er postadressen?
              </h4>
              <p className="leading-relaxed">
                Dojoen ligger i underetasjen i Risørhallen, 4950 Risør. 
                Postadresse: Risør Ju Jutsu Klubb c/o Kittel Bernhard Gjernes, Krags gate 120, 4950 Risør (Org.nr: 996 292 940).
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
