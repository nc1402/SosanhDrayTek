import copy
import unittest
from scripts.build import ROOT,parse_tsv,attach_rules,load

def read(path):
    return (ROOT/path).read_bytes().decode("utf-8-sig")

class Catalog(unittest.TestCase):
    def test_all(self):
        data=load(read)
        for k,cat in data.items():
            for row in cat["rows"]:
                self.assertEqual(len(row["vals"]),len(cat["models"]))
            self.assertTrue(cat["rules"])
    def test_insert_column_and_row(self):
        raw="\ufeff\tModel\tV1111\tV3333\r\n\tVPN\t\t\r\n\tTest\t✓\t-\r\n\tName\tabc\rxyz\t\r\n"
        before=parse_tsv(raw,"router")
        self.assertEqual(before["rows"][1]["vals"],["abc\nxyz",""])
        after=parse_tsv(raw.replace("\tV3333","\tV2222\tV3333").replace("✓\t-","✓\tCó\t-").replace("xyz\t","xyz\t2\t")+"\tNew\t1\t2\t3\r\n","router")
        self.assertEqual(after["models"][1]["name"],"V2222")
        self.assertEqual(after["rows"][0]["vals"][2],"-")
        self.assertEqual(after["rows"][-1]["label"],"New")
    def test_quoted_cells(self):
        t='Model\tM1\tM2\nSwitch Type\t"a\tb"\t"c\nd"\n'
        self.assertEqual(parse_tsv(t,"sw")["rows"][0]["vals"],["a\tb","c\nd"])
    def test_blocks_bad_table(self):
        for bad in ["Model\tA\tA\nX\t✓\t✓", "Model\tA\tB\nF\t✓",
                    "Model\tA\tB\nF\t✓\t✓\t✓","Model\tA\tB\nF\t1\t1\nF\t2\t2",
                    "Model\tA\tB\nF\t1\t#REF!"]:
            with self.assertRaises(ValueError):
                parse_tsv(bad,"ap")
    def test_bad_rule(self):
        data=load(read)
        text=read("AIsearch.md")
        for s in [text.replace("version: 1","version: 1\nversion: 1",1),
                  text.replace("row: ","row: missing-",1),text.replace("op: ","op: unknown-",1),
                  text.replace("tương đương {model}","tương đương {n}",1),
                  text.replace('rows: ["Khả năng chịu tải tốt nhất (Tổng)", "CPU", "RAM",','rows: ["CPU", "RAM",',1)]:
            with self.assertRaises(ValueError):
                attach_rules(s,copy.deepcopy(data))
