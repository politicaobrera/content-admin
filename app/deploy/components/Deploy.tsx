import getDeployActions from "@/app/actions/data/deploy/getDeployActions"
import StartNewDeploy from "./StartNewDeploy"
import { Workflow } from "@/app/types/github"
import Separator from "@/app/components/layout/Separator"

const Deploy = async () => {
  const {data: gitHubActionsData, error} = await getDeployActions()
  const completed = gitHubActionsData?.workflow_runs.filter(i => i.status === "completed")
  const inProgress = gitHubActionsData?.workflow_runs.filter(i => i.status !== "completed")

  return (
    <div className="mt-5 flex flex-col gap-2 mx-auto w-4/6">
      {/* el panel de progreso vive adentro de StartNewDeploy (un solo componente
          cliente decide cuál run mostrar: el que ya estaba corriendo al cargar la
          página, o el que esta pestaña acaba de lanzar) -- evita mostrar dos paneles
          a la vez y evita un router.refresh() que trabe la navegación del sidebar
          mientras hay un deploy en curso (ver comentario en StartNewDeploy.tsx) */}
      <StartNewDeploy initialRunId={inProgress?.[0]?.id ?? null} />
      <Separator />
      <div className="flex flex-col gap-1 mt-2">
      <h2 className="text-2xl font-bold">Procesos anteriores</h2>
        {completed?.map((job:Workflow, idx:number) => (
          <div className="flex gap-4" key={"old-process"+idx}>
            <div>
              {job.conclusion}
            </div>
            <div>
              {job.status}
            </div>
            <div>
              {job.name}
            </div>
            <div>
              {job.created_at}
            </div>
          </div>
        ))}
      </div>
    </div>
 )
}

export default Deploy