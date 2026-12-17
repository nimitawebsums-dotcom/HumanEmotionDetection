import { EMOTION_REFERENCES } from "../data/samples";

export function EmotionGuide() {
  return (
    <section id="guide" className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-purple-50">
          Facial Expression Classification Guide
        </h2>
        <p className="text-sm text-purple-200/75 mt-0.5">
          Observable anatomical cues used to distinguish the seven primary emotional states.
        </p>
      </div>

      <div className="bg-[#26154A] border border-[#43277A] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#43277A] bg-[#1F113D] text-xs font-semibold text-purple-300/85">
                <th className="py-3 px-4">Emotion</th>
                <th className="py-3 px-4">Valence &amp; Arousal</th>
                <th className="py-3 px-4">Eyebrows</th>
                <th className="py-3 px-4">Eyes &amp; Lids</th>
                <th className="py-3 px-4">Mouth &amp; Lower Face</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#43277A]">
              {EMOTION_REFERENCES.map((item) => (
                <tr key={item.emotion} className="align-top">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`font-semibold ${item.colorClass}`}>
                      {item.emotion}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-purple-200/85 whitespace-nowrap">
                    <div className="font-mono text-purple-50">{item.valenceRange}</div>
                    <div className="text-purple-300/75 mt-0.5">{item.arousalLevel}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-purple-200/85 leading-relaxed">
                    {item.eyebrows}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-purple-200/85 leading-relaxed">
                    {item.eyes}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-purple-200/85 leading-relaxed">
                    {item.mouth}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
