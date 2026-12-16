/** 每个大区块的标题行：编号 + 标题 + 说明 + 右侧元信息 */
export default function SectionHead({ no, title, desc, meta }) {
  return (
    <div className="sec-head">
      <span className="sec-no">{no}</span>
      <div className="sec-titles">
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
      {meta && <span className="sec-meta">{meta}</span>}
    </div>
  );
}
