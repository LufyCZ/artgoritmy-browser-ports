import com.sun.source.tree.*;
import com.sun.source.util.*;
import java.nio.file.*;
import java.util.*;
import javax.lang.model.type.TypeKind;
import javax.tools.*;

/**
 * Instrument the private TeaVM compilation copy, not the vendored Java.
 * TeaVM's JavaScript target uses JS Number for both float and double.
 */
class FloatRound {
    record Edit(int start, int end, String text) {}

    public static void main(String[] args) throws Exception {
        var root = Path.of(args[0]);
        try (var manager = ToolProvider.getSystemJavaCompiler().getStandardFileManager(null, null, null);
             var paths = Files.list(root)) {
            var files = paths.filter(p -> p.toString().endsWith(".java")).sorted().toList();
            var diagnostics = new DiagnosticCollector<JavaFileObject>();
            var compiler = (JavacTask) ToolProvider.getSystemJavaCompiler().getTask(
                null, manager, diagnostics, List.of("-classpath", args[1], "-proc:none"),
                null, manager.getJavaFileObjectsFromPaths(files));
            var units = compiler.parse();
            compiler.analyze();
            for(var item:diagnostics.getDiagnostics())
                if(item.getKind()==Diagnostic.Kind.ERROR)throw new IllegalStateException(item.toString());
            var trees = Trees.instance(compiler);
            var positions = trees.getSourcePositions();
            for (var unit : units) {
                var path = Path.of(unit.getSourceFile().toUri());
                var source = Files.readString(path);
                var edits = new ArrayList<Edit>();
                new TreePathScanner<Void,Void>() {
                    boolean floatType(TreePath p) {
                        var type = trees.getTypeMirror(p);
                        return type != null && type.getKind() == TypeKind.FLOAT;
                    }
                    int start(Tree t) { return Math.toIntExact(positions.getStartPosition(unit,t)); }
                    int end(Tree t) { return Math.toIntExact(positions.getEndPosition(unit,t)); }
                    void wrap(Tree node) {
                        edits.add(new Edit(start(node),start(node),"FloatSemantics.round("));
                        edits.add(new Edit(end(node),end(node),")"));
                    }
                    @Override public Void visitBinary(BinaryTree node,Void ignored) {
                        switch(node.getKind()) {
                            case PLUS,MINUS,MULTIPLY,DIVIDE,REMAINDER -> {
                                if(floatType(getCurrentPath()))wrap(node);
                            }
                        }
                        return super.visitBinary(node,ignored);
                    }
                    @Override public Void visitTypeCast(TypeCastTree node,Void ignored) {
                        if(floatType(getCurrentPath()))wrap(node);
                        return super.visitTypeCast(node,ignored);
                    }
                    @Override public Void visitCompoundAssignment(CompoundAssignmentTree node,Void ignored) {
                        Tree target=node.getVariable(), rhs=node.getExpression();
                        if(floatType(new TreePath(getCurrentPath(),target))) {
                            var op=switch(node.getKind()) {
                                case PLUS_ASSIGNMENT -> "+";
                                case MINUS_ASSIGNMENT -> "-";
                                case MULTIPLY_ASSIGNMENT -> "*";
                                case DIVIDE_ASSIGNMENT -> "/";
                                case REMAINDER_ASSIGNMENT -> "%";
                                default -> throw new IllegalStateException("Unsupported float assignment: "+node);
                            };
                            // Float compound assignments in this source use local variables and
                            // one array element indexed by a side-effect-free integer sum.
                            var targetText=source.substring(start(target),end(target));
                            if(!targetText.matches("[\\w]+(?:\\s*\\[\\s*\\w+\\s*\\+\\s*\\w+\\s*\\])?"))
                                throw new IllegalStateException("Unsupported assignment target: "+targetText);
                            edits.add(new Edit(end(target),start(rhs)," = FloatSemantics.round("+targetText+op+"("));
                            edits.add(new Edit(end(rhs),end(rhs),"))"));
                        }
                        return super.visitCompoundAssignment(node,ignored);
                    }
                }.scan(unit,null);
                edits.sort(Comparator.comparingInt(Edit::start).reversed());
                var result=new StringBuilder(source);
                for(var edit:edits)result.replace(edit.start(),edit.end(),edit.text());
                Files.writeString(path,result);
            }
            Files.writeString(root.resolve("FloatSemantics.java"),"""
                package ppg.pisces;
                import org.teavm.jso.JSBody;
                final class FloatSemantics {
                    @JSBody(params = "value", script = "return Math.fround(value);")
                    static native float round(float value);
                }
                """);
        }
    }
}
