import getDeployActions from "@/app/actions/data/deploy/getDeployActions";
import getDeployProcess from "@/app/actions/data/deploy/getDeployProcess";
import getDeployRun from "@/app/actions/data/deploy/getDeployRun";
import throwDeployProcess from "@/app/actions/data/deploy/throwDeployProcess";
import cancelDeployProcess from "@/app/actions/data/deploy/cancelDeployProcess";
import { GitHubWorkflowJobs, GitHubWorkflowRuns, Workflow } from "@/app/types/github";
import { iResponseOne } from "@/app/types/responses";

export default function useDeploy(){
  const throwProcess = async (fullRebuild: boolean = false) : Promise<iResponseOne<any>> => {
    const {data, error} = await throwDeployProcess(fullRebuild);
    return {data, error};
  }

  const getProcess = async (runId: number) : Promise<iResponseOne<GitHubWorkflowJobs>> => {
    const {data, error} = await getDeployProcess(runId);
    return {data, error};
  }

  const getRun = async (runId: number) : Promise<iResponseOne<Workflow>> => {
    const {data, error} = await getDeployRun(runId);
    return {data, error};
  }

  const getActions = async () : Promise<iResponseOne<GitHubWorkflowRuns>> => {
    const {data, error} = await getDeployActions();
    return {data, error};
  }

  const cancelProcess = async (runId: number) : Promise<iResponseOne<any>> => {
    const {data, error} = await cancelDeployProcess(runId);
    return {data, error};
  }

  return {throwProcess, getProcess, getRun, getActions, cancelProcess}

}