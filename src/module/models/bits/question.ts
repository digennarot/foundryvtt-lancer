import fields = foundry.data.fields;

export interface BondQuestionData {
  question: string;
  options: Array<string>;
}

const defineBondQuestionFieldSchema = () => {
  return {
    question: new fields.StringField({ nullable: false, initial: "" }),
    options: new fields.ArrayField(new fields.StringField({ nullable: false, initial: "" })),
  };
};

type BondQuestionFieldSchema = ReturnType<typeof defineBondQuestionFieldSchema>;

export class BondQuestionField<
  Options extends fields.SchemaField.Options<BondQuestionFieldSchema> = fields.SchemaField.DefaultOptions,
> extends fields.SchemaField<BondQuestionFieldSchema, Options> {
  constructor(options?: Options) {
    super(defineBondQuestionFieldSchema(), options);
  }
}

export function unpackQuestion(data: any): BondQuestionData {
  return {
    question: data.question,
    options: data.options,
  };
}
