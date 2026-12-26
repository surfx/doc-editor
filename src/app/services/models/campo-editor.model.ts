/** Espelha br.gov.serpro.sinesp.ppe.rest.dto.CampoEditorDTO (GET modelo-peca-procedimento/camposEditor) */
export interface CampoEditorDTO {
  grupoPai: string;
  grupo: string;
  id: string;
  descricao: string;
}

/** Resposta de camposEditor: grupo pai -> campos, ordenado por grupo pai */
export type CamposEditorMap = Record<string, CampoEditorDTO[]>;
